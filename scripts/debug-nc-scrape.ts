/**
 * Debug NC scraping - see what's on the page
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

async function debug() {
  console.log('Opening browser with saved session...\n');

  const browser = await puppeteer.launch({
    headless: false, // See what's happening
    userDataDir: USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1280, height: 900 },
  });

  const page = await browser.newPage();

  try {
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await page.waitForSelector('#lastName', { timeout: 10000 });

    console.log('Page loaded. Searching for SMITH...\n');

    // Fill and search
    await page.type('#lastName', 'SMITH', { delay: 50 });
    await new Promise(r => setTimeout(r, 1000));

    // Screenshot before clicking
    await page.screenshot({ path: '/tmp/nc-debug-1-before-search.png' });
    console.log('Screenshot: /tmp/nc-debug-1-before-search.png');

    // Click search
    await page.click('#btn-turnstile');

    // Wait for results
    console.log('Waiting for results...');
    await new Promise(r => setTimeout(r, 8000));

    // Screenshot after search
    await page.screenshot({ path: '/tmp/nc-debug-2-after-search.png', fullPage: true });
    console.log('Screenshot: /tmp/nc-debug-2-after-search.png');

    // Log page content
    const pageText = await page.evaluate(() => document.body.innerText);
    console.log('\n--- PAGE TEXT (first 2000 chars) ---');
    console.log(pageText.substring(0, 2000));

    // Look for any table or result elements
    console.log('\n--- LOOKING FOR RESULTS ---');

    const tableInfo = await page.evaluate(() => {
      const tables = document.querySelectorAll('table');
      const rows = document.querySelectorAll('table tbody tr');
      const cards = document.querySelectorAll('.card, [class*="result"], [class*="property"]');

      return {
        tableCount: tables.length,
        rowCount: rows.length,
        cardCount: cards.length,
        firstRowHtml: rows[0]?.outerHTML?.substring(0, 500) || 'No rows',
        allTableHtml: tables[0]?.outerHTML?.substring(0, 1000) || 'No tables',
      };
    });

    console.log('Tables found:', tableInfo.tableCount);
    console.log('Rows found:', tableInfo.rowCount);
    console.log('Cards found:', tableInfo.cardCount);
    console.log('\nFirst row HTML:', tableInfo.firstRowHtml);
    console.log('\nTable HTML:', tableInfo.allTableHtml);

    // Check for pagination or result count
    const resultCount = await page.evaluate(() => {
      const text = document.body.innerText;
      const match = text.match(/(\d+)\s*results?/i) || text.match(/showing\s*(\d+)/i);
      return match ? match[0] : 'No result count found';
    });
    console.log('\nResult count text:', resultCount);

    // Keep browser open to inspect
    console.log('\n\nBrowser will stay open for 30 seconds for inspection...');
    await new Promise(r => setTimeout(r, 30000));

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: '/tmp/nc-debug-error.png', fullPage: true });
  } finally {
    await browser.close();
  }
}

debug();
