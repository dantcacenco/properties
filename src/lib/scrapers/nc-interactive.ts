/**
 * NC Cash Interactive Scraper
 *
 * This scraper opens a visible browser window. The user must:
 * 1. Solve the CAPTCHA when prompted
 * 2. The scraper then automatically extracts data
 *
 * Usage: Run via API endpoint or directly with npx tsx
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, type ScrapedProperty, type ScrapeResult } from './base';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

// Names to search - start with common ones
const SEARCH_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'BROWN', 'JONES',
  'MILLER', 'DAVIS', 'GARCIA', 'WILSON', 'MOORE',
];

export interface NCInteractiveOptions {
  /** Names to search (default: common last names) */
  names?: string[];
  /** Max results per name (default: 100) */
  maxPerName?: number;
  /** Timeout for CAPTCHA solving in ms (default: 120000 = 2 min) */
  captchaTimeout?: number;
}

export async function scrapeNCInteractive(options: NCInteractiveOptions = {}): Promise<ScrapeResult> {
  const {
    names = SEARCH_NAMES.slice(0, 3),
    maxPerName = 100,
    captchaTimeout = 120000,
  } = options;

  const log = await startScrapeLog('NC');

  console.log('='.repeat(60));
  console.log('NC CASH INTERACTIVE SCRAPER');
  console.log('='.repeat(60));
  console.log('\nA browser window will open. Please:');
  console.log('1. Wait for the search page to load');
  console.log('2. Solve the CAPTCHA when it appears');
  console.log('3. The scraper will then automatically search and extract data\n');

  const browser = await puppeteer.launch({
    headless: false, // IMPORTANT: Must be false for manual CAPTCHA
    defaultViewport: { width: 1280, height: 800 },
    args: ['--start-maximized'],
  });

  const page = await browser.newPage();

  let recordsFound = 0;
  let newRecords = 0;
  let updatedRecords = 0;
  const errors: string[] = [];

  try {
    // Navigate to search page
    console.log('Opening NC Cash search page...');
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for form to load
    await page.waitForSelector('#lastName', { timeout: 10000 });
    console.log('Search form loaded.');

    // Wait for user to solve CAPTCHA
    console.log('\n>>> PLEASE SOLVE THE CAPTCHA IN THE BROWSER <<<\n');
    console.log(`Waiting up to ${captchaTimeout / 1000} seconds for CAPTCHA...`);

    // Check if CAPTCHA is resolved by looking for turnstile response
    const captchaSolved = await waitForCaptcha(page, captchaTimeout);

    if (!captchaSolved) {
      throw new Error('CAPTCHA timeout - please solve the CAPTCHA faster next time');
    }

    console.log('CAPTCHA appears to be resolved! Starting automated scraping...\n');

    // Search for each name
    for (const name of names) {
      console.log(`\nSearching for: ${name}`);

      try {
        // Clear and fill the last name field
        await page.click('#lastName', { clickCount: 3 });
        await page.type('#lastName', name, { delay: 30 });

        // Click search
        await page.click('#btn-turnstile');

        // Wait for results
        await page.waitForFunction(
          () => {
            const text = document.body.innerText;
            return text.includes('results') ||
                   text.includes('properties') ||
                   text.includes('No properties') ||
                   document.querySelector('table tbody tr');
          },
          { timeout: 15000 }
        );

        // Extra wait for Angular to render
        await new Promise(r => setTimeout(r, 2000));

        // Extract results
        const results = await extractResults(page, name, maxPerName);
        console.log(`  Found ${results.length} results for ${name}`);

        // Save each result
        for (const result of results) {
          const saveResult = await saveProperty('NC', result);
          recordsFound++;
          if (saveResult === 'new') newRecords++;
          if (saveResult === 'updated') updatedRecords++;
        }

        // Wait between searches
        await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));

      } catch (err) {
        const msg = `Error searching ${name}: ${err instanceof Error ? err.message : 'Unknown'}`;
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
    console.log('SCRAPE COMPLETE');
    console.log(`Records found: ${recordsFound} (${newRecords} new, ${updatedRecords} updated)`);
    console.log('='.repeat(60));

    // Keep browser open for a moment so user can see results
    await new Promise(r => setTimeout(r, 3000));
    await browser.close();
  }
}

async function waitForCaptcha(page: puppeteer.Page, timeout: number): Promise<boolean> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    // Check if turnstile has a response
    const turnstileValue = await page.$eval(
      'input[name="cf-turnstile-response"]',
      (el: HTMLInputElement) => el.value
    ).catch(() => '');

    if (turnstileValue && turnstileValue.length > 10) {
      return true;
    }

    // Also check if we can see results (might have been pre-solved)
    const hasResults = await page.evaluate(() => {
      return document.body.innerText.includes('properties to display') ||
             document.querySelector('table tbody tr') !== null;
    });

    if (hasResults) {
      return true;
    }

    // Wait a bit before checking again
    await new Promise(r => setTimeout(r, 1000));
    process.stdout.write('.');
  }

  return false;
}

async function extractResults(page: puppeteer.Page, searchName: string, maxResults: number): Promise<ScrapedProperty[]> {
  const results: ScrapedProperty[] = [];

  // Try to extract from table
  const tableData = await page.evaluate(() => {
    const rows = document.querySelectorAll('table tbody tr');
    const data: Array<{
      ownerName: string;
      propertyType: string;
      holderName: string;
      value: string;
      propertyId: string;
      address?: string;
    }> = [];

    rows.forEach((row, index) => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 3) {
        // Try to find checkbox with property ID
        const checkbox = row.querySelector('input[type="checkbox"]');
        const propertyId = checkbox?.getAttribute('value') ||
                          checkbox?.getAttribute('data-property-id') ||
                          row.getAttribute('data-id') ||
                          `NC-${Date.now()}-${index}`;

        // Extract visible data
        const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');

        // Find the cell that looks like a dollar amount
        let valueText = '0';
        let holderText = '';
        let typeText = '';

        cellTexts.forEach(text => {
          if (text.match(/^\$[\d,]+/)) {
            valueText = text;
          } else if (text.length > 5 && !text.includes('$')) {
            if (!holderText) holderText = text;
            else if (!typeText) typeText = text;
          }
        });

        data.push({
          ownerName: cellTexts[0] || 'Unknown',
          propertyType: typeText || cellTexts[1] || 'Unknown',
          holderName: holderText || cellTexts[2] || 'Unknown',
          value: valueText.replace(/[^0-9.]/g, ''),
          propertyId,
        });
      }
    });

    return data;
  });

  // Build ScrapedProperty objects
  for (const item of tableData.slice(0, maxResults)) {
    // Try to parse name into city/state
    const ownerName = item.ownerName.toUpperCase();

    results.push({
      ownerName,
      ownerState: 'NC',
      propertyType: mapPropertyType(item.propertyType),
      reportedValue: parseFloat(item.value) || 0,
      holderName: item.holderName,
      propertyId: item.propertyId,
      sourceUrl: `${SEARCH_URL}#${item.propertyId}`,
    });
  }

  return results;
}

function mapPropertyType(type: string): ScrapedProperty['propertyType'] {
  const t = type.toLowerCase();
  if (t.includes('check') || t.includes('saving') || t.includes('cash') || t.includes('money')) return 'cash';
  if (t.includes('stock') || t.includes('share') || t.includes('equity')) return 'stock';
  if (t.includes('insurance') || t.includes('policy')) return 'insurance';
  if (t.includes('dividend')) return 'dividends';
  if (t.includes('wage') || t.includes('payroll') || t.includes('salary')) return 'wages';
  if (t.includes('refund')) return 'refunds';
  if (t.includes('safe') || t.includes('deposit box')) return 'safe_deposit';
  return 'other';
}

// Direct execution
if (require.main === module) {
  scrapeNCInteractive({
    names: ['SMITH'],
    maxPerName: 20,
    captchaTimeout: 120000,
  }).then(result => {
    console.log('\nFinal result:', result);
    process.exit(result.success ? 0 : 1);
  });
}
