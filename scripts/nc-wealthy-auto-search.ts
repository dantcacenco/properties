/**
 * Automated NC Cash search for wealthy family names
 * Connects to existing browser on port 9222
 * Uses proven extraction logic from nc-full-extract.ts
 *
 * Usage: npx tsx scripts/nc-wealthy-auto-search.ts
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

// Skip CECIL since we already extracted it
const WEALTHY_NAMES = [
  'VANDERBILT', 'GROVE', 'SEELY',
  'REED', 'BAIRD', 'PATTON', 'MCDOWELL', 'PACK', 'WESTALL', 'VANCE',
  'THORNTON', 'MORRISON', 'BLACKWELL', 'RUTHERFORD', 'BRADFORD',
  'WELLINGTON', 'WORTHINGTON', 'PEMBERTON', 'KINGSTON', 'WINDSOR',
  'REYNOLDS', 'DAVIDSON', 'MONTGOMERY', 'FITZGERALD', 'HAMILTON',
  'MERRIMON', 'RANKIN', 'WEAVER', 'JUSTICE'
];

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

interface Property {
  ownerName: string;
  coOwner: string | null;
  relation: string;
  address: string;
  amount: number;
  amountDisplay: string;
  isOverHundred: boolean;
  reportedBy: string;
  propertyId: string;
  searchTerm: string;
  state: string;
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function cleanField(text: string): string {
  return text
    .replace(/^Owner Name:\s*/i, '')
    .replace(/^Co-Owner Name:\s*/i, '')
    .replace(/^Owner Relation:\s*/i, '')
    .replace(/^Address:\s*/i, '')
    .replace(/^Amount:\s*/i, '')
    .replace(/^Reported By:\s*/i, '')
    .replace(/^Property ID:\s*/i, '')
    .trim();
}

async function extractResults(page: any, searchTerm: string): Promise<Property[]> {
  // Use proven extraction logic from nc-full-extract.ts
  const rawResults = await page.evaluate(() => {
    const data: any[] = [];
    const rows = document.querySelectorAll('table tbody tr');

    rows.forEach((row) => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 7) {
        if (row.textContent?.includes('No properties')) return;

        const ownerName = cells[1]?.textContent?.trim() || '';
        const coOwnerName = cells[2]?.textContent?.trim() || '';
        const ownerRelation = cells[3]?.textContent?.trim() || '';
        const address = cells[4]?.textContent?.trim() || '';
        const amountText = cells[5]?.textContent?.trim() || '';
        const reportedBy = cells[6]?.textContent?.trim() || '';
        const propertyId = cells[7]?.textContent?.trim() || '';

        if (ownerName && ownerName.length > 5) {
          data.push({
            ownerName,
            coOwnerName,
            ownerRelation,
            address,
            amountText,
            reportedBy,
            propertyId,
          });
        }
      }
    });

    return data;
  });

  // Clean the data (same as nc-full-extract.ts)
  return rawResults.map((r: any) => {
    const owner = cleanField(r.ownerName);
    const amtText = cleanField(r.amountText);
    let amount = 0;
    let isOverHundred = false;

    if (amtText.toLowerCase().includes('over')) {
      isOverHundred = true;
      amount = 100;
    } else {
      amount = parseFloat(amtText.replace(/[$,]/g, '')) || 0;
    }

    return {
      ownerName: owner,
      coOwner: cleanField(r.coOwnerName) || null,
      relation: cleanField(r.ownerRelation),
      address: cleanField(r.address),
      amount,
      amountDisplay: amtText,
      isOverHundred,
      reportedBy: cleanField(r.reportedBy),
      propertyId: cleanField(r.propertyId),
      searchTerm,
      state: 'NC',
      sourceUrl: `https://unclaimed.nccash.gov/app/claim-search?propertyId=${cleanField(r.propertyId)}`,
    };
  });
}

async function searchAndExtract(page: any, surname: string): Promise<Property[]> {
  console.log(`\n  Searching for: ${surname}`);

  try {
    // Go to search page
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await delay(1500);

    // Clear and fill last name field
    await page.waitForSelector('#lastName', { timeout: 10000 });
    await page.click('#lastName', { clickCount: 3 });
    await page.type('#lastName', surname, { delay: 50 });

    // Click search button
    await page.click('#btn-turnstile');

    // Wait for results
    await delay(4000);

    // Check for CAPTCHA
    const pageContent = await page.content();
    if (pageContent.includes('Please wait while we verify') || pageContent.includes('Checking your browser')) {
      console.log('    CAPTCHA detected - waiting 30s for manual solve...');
      await delay(30000);
    }

    // Extract all pages of results
    let allResults: Property[] = [];
    let pageNum = 1;
    let hasMore = true;

    while (hasMore && pageNum <= 10) {
      const results = await extractResults(page, surname);
      console.log(`    Page ${pageNum}: ${results.length} results`);

      if (results.length > 0) {
        allResults = allResults.concat(results);

        // Check for next page
        const hasNext = await page.evaluate(() => {
          const links = document.querySelectorAll('a');
          for (const link of links) {
            if (link.textContent?.trim() === 'Next' &&
                !link.classList.contains('disabled') &&
                !link.parentElement?.classList.contains('disabled')) {
              (link as HTMLElement).click();
              return true;
            }
          }
          return false;
        });

        if (hasNext) {
          await delay(2500);
          pageNum++;
        } else {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    }

    console.log(`    Total: ${allResults.length} properties`);
    return allResults;

  } catch (error) {
    console.log(`    Error: ${(error as Error).message}`);
    return [];
  }
}

async function main() {
  console.log('========================================');
  console.log('NC Cash Wealthy Family Auto-Search');
  console.log('========================================');
  console.log(`Searching ${WEALTHY_NAMES.length} surnames\n`);

  // Connect to existing browser
  console.log('Connecting to browser on port 9222...');

  let browser;
  try {
    browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
  } catch (error) {
    console.log('ERROR: Browser not running!');
    console.log('First run: npx tsx scripts/nc-remote-browser.ts open');
    process.exit(1);
  }

  const pages = await browser.pages();
  const page = pages.find(p => p.url().includes('nccash.gov')) || pages[0];

  console.log('Connected!\n');

  const allResults: Property[] = [];

  for (let i = 0; i < WEALTHY_NAMES.length; i++) {
    const surname = WEALTHY_NAMES[i];
    console.log(`[${i + 1}/${WEALTHY_NAMES.length}]`);

    const results = await searchAndExtract(page, surname);
    allResults.push(...results);

    // Rate limiting
    if (i < WEALTHY_NAMES.length - 1) {
      console.log('    Waiting 2s...');
      await delay(2000);
    }
  }

  console.log('\n========================================');
  console.log('Search Complete!');
  console.log('========================================');
  console.log(`Total properties found: ${allResults.length}`);

  // Filter for high value
  const highValue = allResults.filter(r => r.amount >= 100 || r.isOverHundred);
  console.log(`High-value properties ($100+): ${highValue.length}`);

  // Calculate totals
  const totalKnown = allResults.filter(r => !r.isOverHundred).reduce((s, r) => s + r.amount, 0);
  const overHundredCount = allResults.filter(r => r.isOverHundred).length;
  const estTotal = totalKnown + (overHundredCount * 150);

  console.log(`Total known value: $${totalKnown.toFixed(2)}`);
  console.log(`Properties over $100: ${overHundredCount}`);
  console.log(`Estimated total value: $${estTotal.toFixed(2)}`);

  // Save results
  const resultsDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }

  const timestamp = Date.now();
  const filepath = path.join(resultsDir, `wealthy-families-${timestamp}.json`);
  fs.writeFileSync(filepath, JSON.stringify(allResults, null, 2));
  console.log(`\nSaved to: ${filepath}`);

  // Show top 20 by value
  const sorted = [...allResults].sort((a, b) => b.amount - a.amount);
  console.log('\n\nTop 20 Properties by Value:');
  console.log('----------------------------------------');
  sorted.slice(0, 20).forEach((p, i) => {
    console.log(`${i + 1}. ${p.ownerName}`);
    console.log(`   $${p.amount.toLocaleString()} | ${p.address.substring(0, 40)}`);
  });

  browser.disconnect();
  console.log('\n\nDone! Browser still running.');
}

main().catch(console.error);
