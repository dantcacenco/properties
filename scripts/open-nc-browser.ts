/**
 * Simply opens NC Cash in a browser with session persistence.
 * You search manually, results stay in browser for you to use.
 *
 * Usage: npx tsx scripts/open-nc-browser.ts
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

if (!fs.existsSync(USER_DATA_DIR)) {
  fs.mkdirSync(USER_DATA_DIR, { recursive: true });
}

async function main() {
  console.log('');
  console.log('Opening NC Cash search page...');
  console.log('');
  console.log('Instructions:');
  console.log('  1. Solve CAPTCHA if it appears (check the box)');
  console.log('  2. Search for names manually');
  console.log('  3. Results will appear in the browser');
  console.log('  4. Browser session is saved for next time');
  console.log('');
  console.log('Browser will stay open. Close it manually when done.');
  console.log('(Or press Ctrl+C in this terminal)');
  console.log('');

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    defaultViewport: null,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--start-maximized',
    ],
  });

  const pages = await browser.pages();
  const page = pages[0] || await browser.newPage();

  await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 60000 });

  console.log('Browser opened! Search for unclaimed property...');

  // Keep process running until browser is closed
  browser.on('disconnected', () => {
    console.log('Browser closed. Session saved.');
    process.exit(0);
  });

  // Keep alive
  await new Promise(() => {});
}

main().catch(console.error);
