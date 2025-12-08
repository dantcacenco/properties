/**
 * Search NC Cash for wealthy Asheville-area families
 *
 * Wealthy Neighborhoods:
 * - Biltmore Forest (28803) - median home $1.25M
 * - Grove Park (28801) - historic wealthy area
 * - The Cliffs at Walnut Cove - luxury golf community
 * - Southcliff - upscale community
 * - The Ramble at Biltmore - luxury community
 * - Lakeview Park - wealthy area
 * - Town Mountain (28804) - affluent mountain area
 *
 * Usage: npx tsx scripts/search-wealthy-families.ts
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import { db, initializeDatabase } from '../src/lib/db';
import { properties, leads, contacts } from '../src/lib/db/schema';
import { eq, and } from 'drizzle-orm';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session-wealthy');

// Prominent Asheville-area wealthy family surnames
const WEALTHY_FAMILY_NAMES = [
  // Biltmore/Vanderbilt legacy families
  'CECIL',
  'VANDERBILT',
  'GROVE',
  'SEELY',

  // Historic Asheville wealthy families
  'REED',
  'BAIRD',
  'PATTON',
  'MCDOWELL',
  'PACK',
  'WESTALL',
  'VANCE',

  // Common surnames in luxury neighborhoods
  'THORNTON',
  'MORRISON',
  'WHITFIELD',
  'ASHWORTH',
  'BLACKWELL',
  'RUTHERFORD',
  'BRADFORD',
  'WELLINGTON',
  'WORTHINGTON',
  'PEMBERTON',
  'KINGSTON',
  'WINDSOR',
  'STERLING',
  'HARTWELL',
  'PRESCOTT',

  // The Cliffs community common names
  'NICKLAUS',
  'REYNOLDS',
  'DAVIDSON',
  'MONTGOMERY',
  'FITZGERALD',
  'HAMILTON',
  'CHAMBERLAIN',

  // Buncombe County old money names
  'MERRIMON',
  'RANKIN',
  'WEAVER',
  'JUSTICE',
];

// Asheville-area cities to filter for
const ASHEVILLE_CITIES = [
  'ASHEVILLE',
  'BILTMORE FOREST',
  'BILTMORE',
  'ARDEN',
  'FAIRVIEW',
  'BLACK MOUNTAIN',
  'WEAVERVILLE',
  'WOODFIN',
  'MONTREAT',
  'SWANNANOA',
];

interface Property {
  ownerName: string;
  ownerCity?: string;
  ownerState?: string;
  propertyType: string;
  holderName: string;
  value: number;
  propertyId: string;
  state: string;
  searchTerm: string;
  scrapedAt: string;
}

async function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function searchForName(page: any, surname: string): Promise<Property[]> {
  console.log(`\n  Searching for: ${surname}`);

  try {
    // Navigate to search page
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await delay(2000);

    // Wait for form
    await page.waitForSelector('#lastName', { timeout: 10000 });

    // Clear and fill search
    await page.click('#lastName', { clickCount: 3 });
    await page.type('#lastName', surname, { delay: 30 });

    // Click search
    await page.click('#btn-turnstile');

    // Wait for results
    await delay(5000);

    // Check for CAPTCHA
    const pageText = await page.evaluate(() => document.body.innerText);
    if (pageText.includes('Please wait while we verify') || pageText.includes('Checking your browser')) {
      console.log('    CAPTCHA detected - please solve it manually');
      console.log('    Waiting 30 seconds...');
      await delay(30000);
    }

    // Extract results
    const results = await page.evaluate((searchTerm: string) => {
      const data: Property[] = [];
      const rows = document.querySelectorAll('table tbody tr');

      rows.forEach((row, idx) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 4) {
          const text = row.textContent || '';
          if (text.includes('No properties to display')) return;

          const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');

          let value = 0;
          let ownerName = '';
          let propertyType = '';
          let holderName = '';

          cellTexts.forEach((t) => {
            if (t.match(/^\$?[\d,]+\.?\d*$/) || t.includes('$')) {
              const num = parseFloat(t.replace(/[$,]/g, ''));
              if (!isNaN(num) && num > value) value = num;
            } else if (t.length > 2 && !ownerName && !t.match(/^[\d.]+$/)) {
              ownerName = t;
            } else if (t.length > 2 && ownerName && !propertyType) {
              propertyType = t;
            } else if (t.length > 2 && propertyType && !holderName) {
              holderName = t;
            }
          });

          const checkbox = row.querySelector('input[type="checkbox"]');
          const propertyId = checkbox?.getAttribute('value') ||
                            checkbox?.id ||
                            `NC-${Date.now()}-${idx}`;

          if (ownerName) {
            data.push({
              ownerName,
              propertyType: propertyType || 'Unknown',
              holderName: holderName || 'Unknown',
              value,
              propertyId,
              state: 'NC',
              searchTerm,
              scrapedAt: new Date().toISOString(),
            });
          }
        }
      });

      return data;
    }, surname);

    // Filter for high-value properties ($500+)
    const highValue = results.filter(r => r.value >= 500);
    console.log(`    Found ${results.length} total, ${highValue.length} high-value ($500+)`);

    return highValue;

  } catch (error) {
    console.log(`    Error searching ${surname}:`, (error as Error).message);
    return [];
  }
}

async function saveToDatabase(allResults: Property[]) {
  console.log(`\n\nSaving ${allResults.length} properties to database...`);

  initializeDatabase();

  let added = 0;
  let skipped = 0;
  let leadsCreated = 0;

  for (const prop of allResults) {
    // Check if property already exists
    const existing = db
      .select()
      .from(properties)
      .where(
        and(
          eq(properties.ownerName, prop.ownerName),
          eq(properties.state, 'NC')
        )
      )
      .get();

    if (existing) {
      skipped++;
      continue;
    }

    // Parse owner name for city/state
    let ownerCity = 'ASHEVILLE';
    let ownerState = 'NC';

    // Insert property
    const result = db.insert(properties).values({
      externalId: prop.propertyId,
      ownerName: prop.ownerName,
      ownerCity,
      ownerState,
      propertyType: prop.propertyType,
      holderName: prop.holderName,
      reportedValue: prop.value,
      state: 'NC',
      sourceUrl: SEARCH_URL,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run();

    const propertyId = result.lastInsertRowid as number;
    added++;

    // Auto-create lead for high-value properties ($1000+)
    if (prop.value >= 1000) {
      const fee = Math.min(prop.value * 0.10, 1000); // 10% capped at $1000 for NC

      db.insert(leads).values({
        propertyId,
        status: 'new',
        priority: prop.value >= 5000 ? 'high' : 'medium',
        estimatedValue: prop.value,
        potentialFee: fee,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).run();

      leadsCreated++;
    }
  }

  console.log(`  Added: ${added}`);
  console.log(`  Skipped (duplicates): ${skipped}`);
  console.log(`  Leads created: ${leadsCreated}`);
}

async function main() {
  console.log('========================================');
  console.log('Wealthy Asheville Families NC Cash Search');
  console.log('========================================');
  console.log(`Searching for ${WEALTHY_FAMILY_NAMES.length} family surnames`);
  console.log('');

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1400, height: 900 },
  });

  const page = await browser.newPage();

  let allResults: Property[] = [];

  try {
    for (let i = 0; i < WEALTHY_FAMILY_NAMES.length; i++) {
      const surname = WEALTHY_FAMILY_NAMES[i];
      console.log(`\n[${i + 1}/${WEALTHY_FAMILY_NAMES.length}]`);

      const results = await searchForName(page, surname);
      allResults = allResults.concat(results);

      // Rate limiting - wait between searches
      if (i < WEALTHY_FAMILY_NAMES.length - 1) {
        console.log('    Waiting 3s before next search...');
        await delay(3000);
      }
    }

    console.log('\n========================================');
    console.log('Search Complete!');
    console.log('========================================');
    console.log(`Total high-value properties found: ${allResults.length}`);

    // Save raw results to file
    const resultsDir = path.join(process.cwd(), 'data', 'scraped');
    if (!fs.existsSync(resultsDir)) {
      fs.mkdirSync(resultsDir, { recursive: true });
    }
    const filename = `wealthy-families-${Date.now()}.json`;
    const filepath = path.join(resultsDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(allResults, null, 2));
    console.log(`\nRaw results saved to: ${filepath}`);

    // Save to database
    await saveToDatabase(allResults);

    // Show top properties by value
    const sorted = allResults.sort((a, b) => b.value - a.value);
    console.log('\n\nTop 20 Properties by Value:');
    console.log('----------------------------------------');
    sorted.slice(0, 20).forEach((p, i) => {
      console.log(`${i + 1}. ${p.ownerName}`);
      console.log(`   $${p.value.toLocaleString()} | ${p.propertyType}`);
    });

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: '/tmp/wealthy-search-error.png', fullPage: true });
  } finally {
    console.log('\nBrowser closing in 5 seconds...');
    await delay(5000);
    await browser.close();
  }
}

main().catch(console.error);
