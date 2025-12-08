/**
 * Parallel social profile discovery with multiple browser instances
 * Faster processing while avoiding rate limits
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq, isNull, sql } from 'drizzle-orm';
import puppeteer, { Browser, Page } from 'puppeteer';

const NUM_WORKERS = 6; // Number of parallel browsers
const DELAY_PER_CHECK = 100; // ms between checks within a worker
const DELAY_BETWEEN_CONTACTS = 200; // ms between contacts

// Fewer but more common username patterns for speed
function generateUsernames(firstName: string, lastName: string): string[] {
  const f = firstName.toLowerCase().replace(/[^a-z]/g, '');
  const l = lastName.toLowerCase().replace(/[^a-z]/g, '');
  if (!f || !l) return [];

  // Only most common patterns - 5 instead of 10
  return [
    `${f}.${l}`,      // john.smith
    `${f}${l}`,       // johnsmith
    `${f[0]}${l}`,    // jsmith
    `${f}_${l}`,      // john_smith
    `${l}${f}`,       // smithjohn
  ];
}

async function checkInstagram(page: Page, username: string): Promise<{ exists: boolean; displayName?: string }> {
  try {
    await page.goto(`https://www.instagram.com/${username}/`, { waitUntil: 'commit', timeout: 5000 });
    await delay(500); // Brief wait for title
    const title = await page.title();
    if (title.toLowerCase().includes(`@${username.toLowerCase()}`) && title.includes('Instagram')) {
      const nameMatch = title.match(/^([^(]+)\s*\(@/);
      return { exists: true, displayName: nameMatch ? nameMatch[1].trim() : undefined };
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}

async function checkFacebook(page: Page, username: string): Promise<{ exists: boolean; displayName?: string }> {
  try {
    await page.goto(`https://www.facebook.com/${username}`, { waitUntil: 'commit', timeout: 5000 });
    await delay(500); // Brief wait for title
    const title = await page.title();
    if (!title.includes('Page Not Found') && !title.includes('Log in') && title.includes('|') && title.includes('Facebook')) {
      const nameMatch = title.match(/^(.+?)\s*\|/);
      if (nameMatch && nameMatch[1].length > 2) {
        return { exists: true, displayName: nameMatch[1].trim() };
      }
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function processContact(
  page: Page,
  contact: { id: number; firstName: string | null; lastName: string | null; city: string | null; state: string | null },
  workerId: number
): Promise<{ instagram: number; facebook: number }> {
  const firstName = contact.firstName || '';
  const lastName = contact.lastName || '';
  const usernames = generateUsernames(firstName, lastName);

  if (usernames.length === 0) {
    db.update(contacts)
      .set({ socialProfilesCheckedAt: new Date().toISOString() })
      .where(eq(contacts.id, contact.id))
      .run();
    return { instagram: 0, facebook: 0 };
  }

  const foundInstagram: string[] = [];
  const foundFacebook: string[] = [];

  for (const username of usernames) {
    const igResult = await checkInstagram(page, username);
    if (igResult.exists) {
      foundInstagram.push(JSON.stringify({
        url: `https://www.instagram.com/${username}/`,
        username,
        displayName: igResult.displayName
      }));
    }
    await delay(DELAY_PER_CHECK);

    const fbResult = await checkFacebook(page, username);
    if (fbResult.exists) {
      foundFacebook.push(JSON.stringify({
        url: `https://www.facebook.com/${username}`,
        username,
        displayName: fbResult.displayName
      }));
    }
    await delay(DELAY_PER_CHECK);
  }

  db.update(contacts)
    .set({
      potentialInstagramUrls: foundInstagram.length > 0 ? `[${foundInstagram.join(',')}]` : null,
      potentialFacebookUrls: foundFacebook.length > 0 ? `[${foundFacebook.join(',')}]` : null,
      socialProfilesCheckedAt: new Date().toISOString(),
    })
    .where(eq(contacts.id, contact.id))
    .run();

  return {
    instagram: foundInstagram.length > 0 ? 1 : 0,
    facebook: foundFacebook.length > 0 ? 1 : 0
  };
}

async function worker(
  workerId: number,
  contactIds: number[],
  stats: { processed: number; instagram: number; facebook: number }
) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36');
  await page.setViewport({ width: 1280, height: 800 });

  for (const contactId of contactIds) {
    const contact = db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        city: contacts.city,
        state: contacts.state,
      })
      .from(contacts)
      .where(eq(contacts.id, contactId))
      .get();

    if (!contact) continue;

    const result = await processContact(page, contact, workerId);
    stats.processed++;
    stats.instagram += result.instagram;
    stats.facebook += result.facebook;

    // Log progress every 10 contacts per worker
    if (stats.processed % (NUM_WORKERS * 10) === 0) {
      console.log(`[Progress] Processed: ${stats.processed} | Instagram: ${stats.instagram} | Facebook: ${stats.facebook}`);
    }

    await delay(DELAY_BETWEEN_CONTACTS);
  }

  await browser.close();
}

async function main() {
  initializeDatabase();

  const batchSize = parseInt(process.argv[2]) || 2000;

  console.log(`Parallel Social Discovery (${NUM_WORKERS} workers)`);
  console.log(`==========================================`);
  console.log(`Batch size: ${batchSize}`);
  console.log(`Workers: ${NUM_WORKERS}`);
  console.log(``);

  // Get unchecked contacts
  const uncheckedContacts = db
    .select({ id: contacts.id })
    .from(contacts)
    .where(isNull(contacts.socialProfilesCheckedAt))
    .limit(batchSize)
    .all();

  console.log(`Found ${uncheckedContacts.length} contacts to process\n`);

  if (uncheckedContacts.length === 0) {
    console.log('All contacts have been checked!');
    return;
  }

  // Split contacts among workers
  const contactIds = uncheckedContacts.map(c => c.id);
  const chunkSize = Math.ceil(contactIds.length / NUM_WORKERS);
  const chunks: number[][] = [];

  for (let i = 0; i < NUM_WORKERS; i++) {
    chunks.push(contactIds.slice(i * chunkSize, (i + 1) * chunkSize));
  }

  const stats = { processed: 0, instagram: 0, facebook: 0 };

  console.log(`Starting ${NUM_WORKERS} parallel workers...`);
  console.log(`Each worker processing ~${chunkSize} contacts\n`);

  const startTime = Date.now();

  // Run workers in parallel
  await Promise.all(
    chunks.map((chunk, idx) => worker(idx, chunk, stats))
  );

  const elapsed = (Date.now() - startTime) / 1000;
  const rate = stats.processed / elapsed;

  console.log(`\n==========================================`);
  console.log(`Complete!`);
  console.log(`  Processed: ${stats.processed}`);
  console.log(`  Instagram found: ${stats.instagram}`);
  console.log(`  Facebook found: ${stats.facebook}`);
  console.log(`  Time: ${elapsed.toFixed(1)}s`);
  console.log(`  Rate: ${rate.toFixed(1)} contacts/sec`);
  console.log(`==========================================\n`);

  const remaining = db
    .select({ count: sql<number>`count(*)` })
    .from(contacts)
    .where(isNull(contacts.socialProfilesCheckedAt))
    .get();

  if (remaining && remaining.count > 0) {
    console.log(`Remaining: ${remaining.count}`);
    console.log(`Run again: npx tsx scripts/discover-social-parallel.ts`);
  }
}

main().catch(console.error);
