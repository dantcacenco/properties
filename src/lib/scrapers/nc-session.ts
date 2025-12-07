/**
 * NC Cash Scraper with Session Persistence
 *
 * Strategy:
 * 1. First run: Opens browser, you solve CAPTCHA, session is saved
 * 2. Subsequent runs: Reuses saved session, no CAPTCHA needed
 *
 * The session typically lasts several hours to days.
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, type ScrapedProperty, type ScrapeResult } from './base';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

// Directory to store browser session data
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

const SEARCH_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'BROWN', 'JONES',
  'MILLER', 'DAVIS', 'GARCIA', 'WILSON', 'MOORE',
  'TAYLOR', 'ANDERSON', 'THOMAS', 'JACKSON', 'WHITE',
  'HARRIS', 'MARTIN', 'THOMPSON', 'ROBINSON', 'CLARK',
];

export interface SessionScrapeOptions {
  names?: string[];
  maxPerName?: number;
  headless?: boolean; // Set to false for first run to solve CAPTCHA
}

export async function scrapeNCWithSession(options: SessionScrapeOptions = {}): Promise<ScrapeResult> {
  const {
    names = SEARCH_NAMES.slice(0, 5),
    maxPerName = 50,
    headless = true, // Can run headless after first session is established
  } = options;

  // Ensure session directory exists
  if (!fs.existsSync(USER_DATA_DIR)) {
    fs.mkdirSync(USER_DATA_DIR, { recursive: true });
  }

  const log = await startScrapeLog('NC');

  console.log('='.repeat(60));
  console.log('NC CASH SESSION SCRAPER');
  console.log('='.repeat(60));
  console.log(`Session directory: ${USER_DATA_DIR}`);
  console.log(`Headless mode: ${headless}`);
  console.log('');

  // Check if we have an existing session
  const hasSession = fs.existsSync(path.join(USER_DATA_DIR, 'Default'));
  if (!hasSession && headless) {
    console.log('⚠️  No saved session found!');
    console.log('   Run with headless=false first to solve CAPTCHA and save session.');
    console.log('   Command: npx tsx src/lib/scrapers/nc-session.ts --setup');
    console.log('');
  }

  const browser = await puppeteer.launch({
    headless,
    userDataDir: USER_DATA_DIR, // This saves cookies, localStorage, etc.
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1280,800',
    ],
    defaultViewport: { width: 1280, height: 800 },
  });

  const page = await browser.newPage();

  let recordsFound = 0;
  let newRecords = 0;
  let updatedRecords = 0;
  const errors: string[] = [];

  try {
    // Navigate to search page
    console.log('Navigating to NC Cash...');
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for form to load
    await page.waitForSelector('#lastName', { timeout: 10000 });

    // Check if CAPTCHA is blocking us
    const needsCaptcha = await checkForCaptcha(page);

    if (needsCaptcha) {
      if (headless) {
        throw new Error('CAPTCHA required - run with headless=false to solve it');
      }

      console.log('\n>>> CAPTCHA DETECTED - Please solve it in the browser <<<\n');
      console.log('After solving, the session will be saved for future runs.');

      // Wait for user to solve CAPTCHA (up to 2 minutes)
      const solved = await waitForCaptchaSolution(page, 120000);
      if (!solved) {
        throw new Error('CAPTCHA not solved in time');
      }
      console.log('✓ CAPTCHA solved! Session saved.\n');
    } else {
      console.log('✓ Session valid - no CAPTCHA needed!\n');
    }

    // Now scrape
    for (const name of names) {
      console.log(`Searching: ${name}...`);

      try {
        const results = await searchAndExtract(page, name, maxPerName);
        console.log(`  Found ${results.length} results`);

        for (const property of results) {
          const result = await saveProperty('NC', property);
          recordsFound++;
          if (result === 'new') newRecords++;
          if (result === 'updated') updatedRecords++;
        }

        // Respectful delay between searches
        await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));

      } catch (err) {
        const msg = `Error with ${name}: ${err instanceof Error ? err.message : 'Unknown'}`;
        console.error(`  ${msg}`);
        errors.push(msg);
      }
    }

    await completeScrapeLog(log.id, { recordsFound, newRecords, updatedRecords });

    return {
      success: true,
      recordsFound,
      newRecords,
      updatedRecords,
      errors: errors.length > 0 ? errors.join('; ') : undefined,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await failScrapeLog(log.id, errorMessage);
    return {
      success: false,
      recordsFound,
      newRecords,
      updatedRecords,
      errors: errorMessage,
    };

  } finally {
    console.log('\n' + '='.repeat(60));
    console.log(`Results: ${recordsFound} found (${newRecords} new, ${updatedRecords} updated)`);
    console.log('='.repeat(60));

    await browser.close();
  }
}

async function checkForCaptcha(page: puppeteer.Page): Promise<boolean> {
  // Check for Turnstile iframe or challenge text
  const hasTurnstile = await page.$('iframe[src*="turnstile"]');
  const pageText = await page.evaluate(() => document.body.innerText);

  return !!(hasTurnstile || pageText.includes('verify') || pageText.includes('check the box'));
}

async function waitForCaptchaSolution(page: puppeteer.Page, timeout: number): Promise<boolean> {
  const start = Date.now();

  while (Date.now() - start < timeout) {
    // Check if turnstile response is filled
    const response = await page.$eval(
      'input[name="cf-turnstile-response"]',
      (el: HTMLInputElement) => el.value
    ).catch(() => '');

    if (response && response.length > 10) {
      return true;
    }

    // Check if we can see the search results area (means CAPTCHA passed)
    const canSearch = await page.evaluate(() => {
      const btn = document.querySelector('#btn-turnstile');
      return btn && !btn.hasAttribute('disabled');
    });

    if (canSearch) {
      // Try a test search to confirm
      await page.click('#lastName', { clickCount: 3 });
      await page.type('#lastName', 'TEST');
      await page.click('#btn-turnstile');
      await new Promise(r => setTimeout(r, 3000));

      const results = await page.evaluate(() => document.body.innerText);
      if (!results.includes('verify') && !results.includes('check the box')) {
        return true;
      }
    }

    await new Promise(r => setTimeout(r, 1000));
    process.stdout.write('.');
  }

  return false;
}

async function searchAndExtract(page: puppeteer.Page, lastName: string, maxResults: number): Promise<ScrapedProperty[]> {
  // Clear and fill search
  await page.click('#lastName', { clickCount: 3 });
  await page.type('#lastName', lastName, { delay: 30 });

  // Click search
  await page.click('#btn-turnstile');

  // Wait for results
  await page.waitForFunction(
    () => {
      const text = document.body.innerText;
      return text.includes('results') || text.includes('No properties') ||
             document.querySelector('table tbody tr') !== null;
    },
    { timeout: 15000 }
  ).catch(() => {});

  await new Promise(r => setTimeout(r, 2000));

  // Extract data
  const data = await page.evaluate((searchName) => {
    const results: Array<{
      ownerName: string;
      propertyType: string;
      holderName: string;
      value: number;
      propertyId: string;
      city?: string;
      state?: string;
    }> = [];

    const rows = document.querySelectorAll('table tbody tr');
    rows.forEach((row, idx) => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 3) {
        const texts = Array.from(cells).map(c => c.textContent?.trim() || '');

        // Find value (looks like $X,XXX.XX)
        let value = 0;
        texts.forEach(t => {
          const match = t.match(/\$?([\d,]+\.?\d*)/);
          if (match) {
            const num = parseFloat(match[1].replace(/,/g, ''));
            if (num > value) value = num;
          }
        });

        // Extract property ID from checkbox or row
        const checkbox = row.querySelector('input[type="checkbox"]');
        const propertyId = checkbox?.getAttribute('value') ||
                          checkbox?.id ||
                          `NC-${Date.now()}-${idx}`;

        results.push({
          ownerName: texts[0] || searchName,
          propertyType: texts[1] || 'Unknown',
          holderName: texts[2] || 'Unknown',
          value,
          propertyId,
        });
      }
    });

    return results;
  }, lastName);

  // Map to ScrapedProperty
  return data.slice(0, maxResults).map(item => ({
    ownerName: item.ownerName,
    ownerState: 'NC',
    propertyType: mapType(item.propertyType),
    reportedValue: item.value,
    holderName: item.holderName,
    propertyId: item.propertyId,
    sourceUrl: `${SEARCH_URL}?lastName=${encodeURIComponent(lastName)}#${item.propertyId}`,
  }));
}

function mapType(type: string): ScrapedProperty['propertyType'] {
  const t = type.toLowerCase();
  if (t.includes('check') || t.includes('saving') || t.includes('cash')) return 'cash';
  if (t.includes('stock') || t.includes('share')) return 'stock';
  if (t.includes('insurance')) return 'insurance';
  if (t.includes('dividend')) return 'dividends';
  if (t.includes('wage') || t.includes('payroll')) return 'wages';
  if (t.includes('refund')) return 'refunds';
  if (t.includes('safe deposit')) return 'safe_deposit';
  return 'other';
}

// CLI execution
const args = process.argv.slice(2);
const isSetup = args.includes('--setup');

if (require.main === module) {
  console.log('');
  if (isSetup) {
    console.log('🔧 SETUP MODE - Browser will open for CAPTCHA solving\n');
    scrapeNCWithSession({
      names: ['SMITH'],
      maxPerName: 10,
      headless: false, // Open browser for setup
    }).then(r => {
      console.log('\nSetup complete! Future runs can use headless mode.');
      process.exit(r.success ? 0 : 1);
    });
  } else {
    console.log('📊 SCRAPE MODE - Using saved session\n');
    scrapeNCWithSession({
      names: SEARCH_NAMES.slice(0, 5),
      maxPerName: 50,
      headless: true,
    }).then(r => {
      if (!r.success && r.errors?.includes('CAPTCHA')) {
        console.log('\n💡 Tip: Run with --setup flag to solve CAPTCHA first');
      }
      process.exit(r.success ? 0 : 1);
    });
  }
}

export { scrapeNCWithSession as scrapeNC };
