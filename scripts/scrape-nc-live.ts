/**
 * NC Cash LIVE Scraper
 *
 * Opens browser, you interact, it scrapes what you search for.
 *
 * Usage: npx tsx scripts/scrape-nc-live.ts
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import readline from 'readline';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

// Ensure directories exist
if (!fs.existsSync(USER_DATA_DIR)) {
  fs.mkdirSync(USER_DATA_DIR, { recursive: true });
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question: string): Promise<string> {
  return new Promise(resolve => rl.question(question, resolve));
}

async function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║           NC CASH LIVE SCRAPER                               ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  A browser will open. Here\'s what to do:                     ║');
  console.log('║                                                              ║');
  console.log('║  1. Wait for the page to load                                ║');
  console.log('║  2. If CAPTCHA appears, solve it (check the box)             ║');
  console.log('║  3. Search for a name (e.g., SMITH)                          ║');
  console.log('║  4. Come back here and press ENTER to extract results        ║');
  console.log('║  5. Repeat searches as needed                                ║');
  console.log('║  6. Type "quit" to exit                                      ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    defaultViewport: null, // Use full window
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--start-maximized',
    ],
  });

  const pages = await browser.pages();
  const page = pages[0] || await browser.newPage();

  // Navigate to NC Cash
  console.log('Opening NC Cash search page...\n');
  await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 60000 });

  let totalExtracted = 0;
  const allResults: any[] = [];

  // Data directory for results
  const resultsDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }

  while (true) {
    const input = await ask('\n[Press ENTER to extract current results, or type "quit" to exit]: ');

    if (input.toLowerCase() === 'quit' || input.toLowerCase() === 'q') {
      break;
    }

    console.log('\nExtracting results from current page...');

    try {
      // Extract whatever is on the page
      const results = await page.evaluate(() => {
        const data: any[] = [];
        const rows = document.querySelectorAll('table tbody tr');

        rows.forEach((row, idx) => {
          const cells = row.querySelectorAll('td');
          if (cells.length >= 4) {
            const text = row.textContent || '';

            // Skip "no results" row
            if (text.includes('No properties to display')) return;

            // Extract data from cells
            const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');

            // Try to find value
            let value = 0;
            let ownerName = '';
            let propertyType = '';
            let holderName = '';

            cellTexts.forEach((t, i) => {
              // Value usually has $ or is numeric
              if (t.match(/^\$?[\d,]+\.?\d*$/) || t.includes('$')) {
                const num = parseFloat(t.replace(/[$,]/g, ''));
                if (!isNaN(num) && num > value) value = num;
              }
              // First substantive text is usually owner name
              else if (t.length > 2 && !ownerName && !t.match(/^[\d.]+$/)) {
                ownerName = t;
              }
              // Next texts are type and holder
              else if (t.length > 2 && ownerName && !propertyType) {
                propertyType = t;
              }
              else if (t.length > 2 && propertyType && !holderName) {
                holderName = t;
              }
            });

            // Get checkbox value for property ID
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
                rawCells: cellTexts,
              });
            }
          }
        });

        return data;
      });

      if (results.length === 0) {
        console.log('  No results found on current page.');
        console.log('  Make sure you\'ve:');
        console.log('    1. Solved the CAPTCHA (if present)');
        console.log('    2. Searched for a name');
        console.log('    3. Results are visible in the table');
      } else {
        console.log(`  Found ${results.length} properties!`);
        console.log('');

        results.forEach((r, i) => {
          console.log(`  ${i + 1}. ${r.ownerName}`);
          console.log(`     Type: ${r.propertyType} | Holder: ${r.holderName} | Value: $${r.value}`);
        });

        allResults.push(...results);
        totalExtracted += results.length;

        // Save to file
        const filename = `nc-results-${Date.now()}.json`;
        const filepath = path.join(resultsDir, filename);
        fs.writeFileSync(filepath, JSON.stringify(results, null, 2));
        console.log(`\n  Saved to: ${filepath}`);
      }

    } catch (error) {
      console.error('  Error extracting:', error instanceof Error ? error.message : error);
    }

    console.log(`\nTotal extracted this session: ${totalExtracted}`);
    console.log('Search for another name in the browser, then press ENTER to extract.');
  }

  // Final save
  if (allResults.length > 0) {
    const finalFile = path.join(resultsDir, `nc-all-results-${Date.now()}.json`);
    fs.writeFileSync(finalFile, JSON.stringify(allResults, null, 2));
    console.log(`\nAll ${allResults.length} results saved to: ${finalFile}`);
  }

  console.log('\nClosing browser...');
  rl.close();
  await browser.close();

  console.log('\n✓ Done! Session saved for next time.');
}

main().catch(console.error);
