/**
 * Free contact enrichment using public people search sites
 * No API key required - uses web scraping
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq, isNull, and, sql } from 'drizzle-orm';
import puppeteer, { Page } from 'puppeteer';

interface EnrichmentResult {
  phone?: string;
  email?: string;
  age?: string;
}

// Search TruePeopleSearch (free, no login required)
async function searchTruePeopleSearch(
  page: Page,
  firstName: string,
  lastName: string,
  city?: string,
  state?: string
): Promise<EnrichmentResult> {
  try {
    const location = city && state ? `${city}, ${state}` : state || '';
    const searchUrl = `https://www.truepeoplesearch.com/results?name=${encodeURIComponent(firstName + ' ' + lastName)}&citystatezip=${encodeURIComponent(location)}`;

    await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for results
    await page.waitForSelector('.card-summary, .no-results', { timeout: 10000 }).catch(() => {});

    // Check for phone numbers
    const phone = await page.evaluate(() => {
      const phoneEl = document.querySelector('.phone-number a, [data-link-to-more="phone"]');
      return phoneEl?.textContent?.trim() || null;
    });

    // Check for email (often requires clicking through)
    const email = await page.evaluate(() => {
      const emailEl = document.querySelector('.email a, [data-link-to-more="email"]');
      return emailEl?.textContent?.trim() || null;
    });

    const age = await page.evaluate(() => {
      const ageEl = document.querySelector('.age');
      return ageEl?.textContent?.trim() || null;
    });

    return { phone: phone || undefined, email: email || undefined, age: age || undefined };
  } catch (error) {
    return {};
  }
}

// Search FastPeopleSearch (free alternative)
async function searchFastPeopleSearch(
  page: Page,
  firstName: string,
  lastName: string,
  city?: string,
  state?: string
): Promise<EnrichmentResult> {
  try {
    const location = state || '';
    const searchUrl = `https://www.fastpeoplesearch.com/name/${encodeURIComponent(firstName.toLowerCase() + '-' + lastName.toLowerCase())}_${encodeURIComponent(location.toLowerCase())}`;

    await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for results
    await page.waitForSelector('.card, .no-results', { timeout: 10000 }).catch(() => {});

    const phone = await page.evaluate(() => {
      const phoneEl = document.querySelector('[itemprop="telephone"], .phone-number');
      return phoneEl?.textContent?.trim() || null;
    });

    const email = await page.evaluate(() => {
      const emailEl = document.querySelector('[itemprop="email"], .email-address');
      return emailEl?.textContent?.trim() || null;
    });

    return { phone: phone || undefined, email: email || undefined };
  } catch (error) {
    return {};
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  initializeDatabase();

  const batchSize = parseInt(process.argv[2]) || 20;
  const delayMs = parseInt(process.argv[3]) || 3000;

  console.log('Free People Search Enrichment');
  console.log('==============================');
  console.log(`Batch size: ${batchSize}`);
  console.log(`Delay: ${delayMs}ms`);
  console.log('');

  // Launch browser
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  await page.setViewport({ width: 1280, height: 800 });

  // Get contacts that haven't been enriched
  const unenrichedContacts = db
    .select({
      id: contacts.id,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      city: contacts.city,
      state: contacts.state,
    })
    .from(contacts)
    .where(
      and(
        isNull(contacts.email),
        isNull(contacts.phone),
        isNull(contacts.lastResearchedAt)
      )
    )
    .limit(batchSize)
    .all();

  console.log(`Found ${unenrichedContacts.length} contacts to enrich\n`);

  let enriched = 0;
  let notFound = 0;

  try {
    for (const contact of unenrichedContacts) {
      const firstName = (contact.firstName || '').trim();
      const lastName = (contact.lastName || '').trim();

      if (!firstName || !lastName) {
        console.log(`[${enriched + notFound + 1}] Skipping (no name)`);
        notFound++;
        continue;
      }

      console.log(`[${enriched + notFound + 1}/${unenrichedContacts.length}] ${firstName} ${lastName} (${contact.city}, ${contact.state})`);

      // Try TruePeopleSearch first
      let result = await searchTruePeopleSearch(page, firstName, lastName, contact.city || undefined, contact.state || undefined);

      // If no results, try FastPeopleSearch
      if (!result.phone && !result.email) {
        await delay(1000);
        result = await searchFastPeopleSearch(page, firstName, lastName, contact.city || undefined, contact.state || undefined);
      }

      const updateData: Record<string, any> = {
        lastResearchedAt: new Date().toISOString(),
      };

      if (result.phone) {
        updateData.phone = result.phone;
        console.log(`  ✓ Phone: ${result.phone}`);
      }

      if (result.email) {
        updateData.email = result.email;
        console.log(`  ✓ Email: ${result.email}`);
      }

      if (!result.phone && !result.email) {
        console.log(`  - No data found`);
        notFound++;
      } else {
        enriched++;
      }

      db.update(contacts)
        .set(updateData)
        .where(eq(contacts.id, contact.id))
        .run();

      await delay(delayMs);
    }
  } finally {
    await browser.close();
  }

  console.log('\n========================================');
  console.log('Enrichment complete!');
  console.log(`  Enriched: ${enriched}`);
  console.log(`  Not found: ${notFound}`);
  console.log('========================================\n');

  const remaining = db
    .select({ count: sql<number>`count(*)` })
    .from(contacts)
    .where(
      and(
        isNull(contacts.email),
        isNull(contacts.phone),
        isNull(contacts.lastResearchedAt)
      )
    )
    .get();

  if (remaining && remaining.count > 0) {
    console.log(`Remaining: ${remaining.count}`);
    console.log(`Run again: npx tsx scripts/enrich-free-lookup.ts`);
  }
}

main().catch(console.error);
