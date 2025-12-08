/**
 * Discover potential social media profiles for contacts
 * Uses Puppeteer to check if profiles exist
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq, isNull, sql } from 'drizzle-orm';
import puppeteer, { Browser, Page } from 'puppeteer';

// Generate username variations from name
function generateUsernames(firstName: string, lastName: string): string[] {
  const f = firstName.toLowerCase().replace(/[^a-z]/g, '');
  const l = lastName.toLowerCase().replace(/[^a-z]/g, '');

  if (!f || !l) return [];

  const variations = new Set<string>();

  // firstname.lastname
  variations.add(`${f}.${l}`);
  // firstnamelastname
  variations.add(`${f}${l}`);
  // lastname.firstname
  variations.add(`${l}.${f}`);
  // lastnamefirstname
  variations.add(`${l}${f}`);
  // f.lastname
  variations.add(`${f[0]}.${l}`);
  // flastname
  variations.add(`${f[0]}${l}`);
  // firstname.l
  variations.add(`${f}.${l[0]}`);
  // firstnamel
  variations.add(`${f}${l[0]}`);
  // firstname_lastname
  variations.add(`${f}_${l}`);
  // lastname_firstname
  variations.add(`${l}_${f}`);

  return Array.from(variations);
}

// Check if Instagram profile exists using puppeteer
async function checkInstagram(page: Page, username: string): Promise<{ exists: boolean; displayName?: string }> {
  try {
    const url = `https://www.instagram.com/${username}/`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });

    const title = await page.title();

    // Valid profiles have title like "Name (@username) • Instagram photos and videos"
    // Invalid/nonexistent show "Page not found" or just "Instagram"
    if (title.toLowerCase().includes(`@${username.toLowerCase()}`) &&
        (title.includes('Instagram') || title.includes('photos'))) {
      // Extract display name - everything before the (@ part
      const nameMatch = title.match(/^([^(]+)\s*\(@/);
      return { exists: true, displayName: nameMatch ? nameMatch[1].trim() : undefined };
    }

    // Check for "Page not found" in title or content
    if (title.includes('Page not found') || title === 'Instagram') {
      return { exists: false };
    }

    return { exists: false };
  } catch (error) {
    return { exists: false };
  }
}

// Check if Facebook profile exists using puppeteer
async function checkFacebook(page: Page, username: string): Promise<{ exists: boolean; displayName?: string }> {
  try {
    const url = `https://www.facebook.com/${username}`;
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 15000 });

    const title = await page.title();

    // Valid profiles show the person's name in title
    // Invalid shows "Page Not Found", "Content Not Found", or redirect to login
    if (!title.includes('Page Not Found') &&
        !title.includes('Content Not Found') &&
        !title.includes('Log in') &&
        !title.includes('Log In') &&
        title.includes('|') &&
        title.includes('Facebook')) {
      // Extract name (before | Facebook)
      const nameMatch = title.match(/^(.+?)\s*\|/);
      if (nameMatch && nameMatch[1].length > 2) {
        return { exists: true, displayName: nameMatch[1].trim() };
      }
    }

    return { exists: false };
  } catch (error) {
    return { exists: false };
  }
}

// Delay helper
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function discoverSocialProfiles() {
  initializeDatabase();

  const batchSize = parseInt(process.argv[2]) || 50;
  const delayMs = parseInt(process.argv[3]) || 1000;

  console.log(`Social Profile Discovery (Puppeteer)`);
  console.log(`====================================`);
  console.log(`Batch size: ${batchSize}`);
  console.log(`Delay between contacts: ${delayMs}ms`);
  console.log(``);

  // Launch browser
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  await page.setViewport({ width: 1280, height: 800 });

  // Get contacts that haven't been checked yet
  const uncheckedContacts = db
    .select({
      id: contacts.id,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      city: contacts.city,
      state: contacts.state,
    })
    .from(contacts)
    .where(isNull(contacts.socialProfilesCheckedAt))
    .limit(batchSize)
    .all();

  console.log(`Found ${uncheckedContacts.length} unchecked contacts\n`);

  let processed = 0;
  let instagramFound = 0;
  let facebookFound = 0;

  try {
    for (const contact of uncheckedContacts) {
      const firstName = contact.firstName || '';
      const lastName = contact.lastName || '';

      console.log(`[${processed + 1}/${uncheckedContacts.length}] Checking: ${firstName} ${lastName} (${contact.city}, ${contact.state})`);

      const usernames = generateUsernames(firstName, lastName);

      if (usernames.length === 0) {
        console.log(`  - Skipping (no valid name data)`);
        db.update(contacts)
          .set({ socialProfilesCheckedAt: new Date().toISOString() })
          .where(eq(contacts.id, contact.id))
          .run();
        processed++;
        continue;
      }

      const foundInstagram: string[] = [];
      const foundFacebook: string[] = [];

      // Check each username variation
      for (const username of usernames) {
        console.log(`  - Checking @${username}...`);

        // Check Instagram
        const igResult = await checkInstagram(page, username);
        if (igResult.exists) {
          const url = `https://www.instagram.com/${username}/`;
          foundInstagram.push(JSON.stringify({ url, username, displayName: igResult.displayName }));
          console.log(`    ✓ Instagram: ${igResult.displayName || username}`);
        }

        await delay(300);

        // Check Facebook
        const fbResult = await checkFacebook(page, username);
        if (fbResult.exists) {
          const url = `https://www.facebook.com/${username}`;
          foundFacebook.push(JSON.stringify({ url, username, displayName: fbResult.displayName }));
          console.log(`    ✓ Facebook: ${fbResult.displayName || username}`);
        }

        await delay(300);
      }

      // Update the contact
      db.update(contacts)
        .set({
          potentialInstagramUrls: foundInstagram.length > 0 ? `[${foundInstagram.join(',')}]` : null,
          potentialFacebookUrls: foundFacebook.length > 0 ? `[${foundFacebook.join(',')}]` : null,
          socialProfilesCheckedAt: new Date().toISOString(),
        })
        .where(eq(contacts.id, contact.id))
        .run();

      if (foundInstagram.length > 0) instagramFound++;
      if (foundFacebook.length > 0) facebookFound++;

      processed++;

      // Delay between contacts
      if (processed < uncheckedContacts.length) {
        await delay(delayMs);
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\n========================================`);
  console.log(`Discovery complete!`);
  console.log(`  Processed: ${processed}`);
  console.log(`  Contacts with Instagram: ${instagramFound}`);
  console.log(`  Contacts with Facebook: ${facebookFound}`);
  console.log(`========================================\n`);

  // Show remaining count
  const remaining = db
    .select({ count: sql<number>`count(*)` })
    .from(contacts)
    .where(isNull(contacts.socialProfilesCheckedAt))
    .get();

  if (remaining && remaining.count > 0) {
    console.log(`Remaining unchecked: ${remaining.count}`);
    console.log(`Run again to continue: npx tsx scripts/discover-social-profiles.ts`);
  } else {
    console.log(`All contacts have been checked!`);
  }
}

discoverSocialProfiles().catch(console.error);
