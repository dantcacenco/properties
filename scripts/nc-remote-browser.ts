/**
 * Opens NC Cash browser with remote debugging.
 * You interact with it, then we can connect and extract.
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session-2');

if (!fs.existsSync(USER_DATA_DIR)) {
  fs.mkdirSync(USER_DATA_DIR, { recursive: true });
}

const mode = process.argv[2] || 'open';

async function openBrowser() {
  console.log('\nOpening browser with remote debugging on port 9222...\n');

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--remote-debugging-port=9222',
      '--start-maximized',
    ],
    defaultViewport: null,
  });

  const pages = await browser.pages();
  const page = pages[0] || await browser.newPage();

  await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 60000 });

  console.log('Browser open! Remote debugging at: ws://localhost:9222');
  console.log('\nInstructions:');
  console.log('  1. Solve CAPTCHA if shown');
  console.log('  2. Search for a name');
  console.log('  3. Run: npx tsx scripts/nc-remote-browser.ts extract');
  console.log('\nKeeping browser open...');

  // Keep alive
  browser.on('disconnected', () => {
    console.log('Browser closed.');
    process.exit(0);
  });

  await new Promise(() => {});
}

async function extractFromBrowser() {
  console.log('\nConnecting to browser on port 9222...\n');

  try {
    const browser = await puppeteer.connect({
      browserURL: 'http://localhost:9222',
    });

    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('nccash.gov')) || pages[0];

    if (!page) {
      console.log('No NC Cash page found!');
      return;
    }

    console.log(`Connected to: ${page.url()}`);

    // Screenshot
    await page.screenshot({ path: '/tmp/nc-extract.png', fullPage: true });
    console.log('Screenshot: /tmp/nc-extract.png\n');

    // Extract
    const results = await page.evaluate(() => {
      const data: any[] = [];
      const rows = document.querySelectorAll('table tbody tr');

      rows.forEach((row, idx) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 4) {
          const text = row.textContent || '';
          if (text.includes('No properties to display')) return;

          const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');

          // Skip header-like rows
          if (cellTexts[0]?.includes('Select')) return;

          let value = 0;
          let ownerName = '';
          let propertyType = '';
          let holderName = '';

          cellTexts.forEach((t) => {
            if (t.match(/^\$?[\d,]+\.?\d*$/) || t.includes('$')) {
              const num = parseFloat(t.replace(/[$,]/g, ''));
              if (!isNaN(num) && num > value) value = num;
            } else if (t.length > 2 && !ownerName && !t.match(/^[\d.]+$/) && !t.includes('Claim') && !t.includes('Select')) {
              ownerName = t;
            } else if (t.length > 2 && ownerName && !propertyType) {
              propertyType = t;
            } else if (t.length > 2 && propertyType && !holderName) {
              holderName = t;
            }
          });

          const checkbox = row.querySelector('input[type="checkbox"]');
          const propertyId = checkbox?.getAttribute('value') || `NC-${idx}`;

          if (ownerName && ownerName.length > 3) {
            data.push({
              ownerName,
              propertyType: propertyType || 'Unknown',
              holderName: holderName || 'Unknown',
              value,
              propertyId,
              state: 'NC',
            });
          }
        }
      });

      return data;
    });

    console.log(`Found ${results.length} properties:\n`);

    if (results.length === 0) {
      console.log('No results in table.');
      console.log('Make sure you searched and results are visible.');
    } else {
      results.slice(0, 25).forEach((r, i) => {
        console.log(`${i + 1}. ${r.ownerName}`);
        console.log(`   ${r.propertyType} | $${r.value}`);
      });

      if (results.length > 25) {
        console.log(`\n... and ${results.length - 25} more`);
      }

      // Save
      const resultsDir = path.join(process.cwd(), 'data', 'scraped');
      if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
      }
      const filepath = path.join(resultsDir, `nc-results-${Date.now()}.json`);
      fs.writeFileSync(filepath, JSON.stringify(results, null, 2));
      console.log(`\nSaved: ${filepath}`);
    }

    // Don't close - just disconnect
    browser.disconnect();
    console.log('\nDisconnected (browser still running)');

  } catch (error: any) {
    if (error.message?.includes('ECONNREFUSED')) {
      console.log('Browser not running! Run: npx tsx scripts/nc-remote-browser.ts open');
    } else {
      console.error('Error:', error.message);
    }
  }
}

if (mode === 'extract') {
  extractFromBrowser();
} else {
  openBrowser();
}
