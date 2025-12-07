/**
 * Real NC Cash Scraper
 * Scrapes actual unclaimed property data from https://unclaimed.nccash.gov
 *
 * Note: This site uses Cloudflare Turnstile CAPTCHA protection.
 * In headless mode, we may need to wait for the challenge to complete.
 */

import puppeteer, { Browser, Page } from 'puppeteer';
import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, delay, type ScrapedProperty, type ScrapeResult } from './base';

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

// Common last names to search (NC requires at least a last name)
const SEARCH_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'BROWN', 'JONES',
  'GARCIA', 'MILLER', 'DAVIS', 'RODRIGUEZ', 'MARTINEZ',
];

interface NCPropertyResult {
  ownerName: string;
  propertyId: string;
  propertyType: string;
  holderName: string;
  reportedValue: number;
  city?: string;
  state?: string;
  zipCode?: string;
  sourceUrl: string;
}

export async function scrapeNCReal(options: {
  headless?: boolean;
  maxNames?: number;
  maxResultsPerName?: number;
} = {}): Promise<ScrapeResult> {
  const {
    headless = true,
    maxNames = 3,
    maxResultsPerName = 50,
  } = options;

  const log = await startScrapeLog('NC');
  let browser: Browser | null = null;

  try {
    console.log('[NC Scraper] Starting real scrape...');

    browser = await puppeteer.launch({
      headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
      ],
    });

    const page = await browser.newPage();

    // Set realistic viewport and user agent
    await page.setViewport({ width: 1280, height: 800 });
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    // Disable webdriver detection
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });

    let recordsFound = 0;
    let newRecords = 0;
    let updatedRecords = 0;
    const errors: string[] = [];

    // Search for each name
    const namesToSearch = SEARCH_NAMES.slice(0, maxNames);

    for (const lastName of namesToSearch) {
      console.log(`[NC Scraper] Searching for: ${lastName}`);

      try {
        const results = await searchNCCash(page, lastName, maxResultsPerName);
        console.log(`[NC Scraper] Found ${results.length} results for ${lastName}`);

        for (const result of results) {
          const property: ScrapedProperty = {
            ownerName: result.ownerName,
            ownerCity: result.city,
            ownerState: result.state || 'NC',
            ownerZip: result.zipCode,
            propertyType: mapPropertyType(result.propertyType),
            reportedValue: result.reportedValue,
            holderName: result.holderName,
            propertyId: result.propertyId,
            sourceUrl: result.sourceUrl,
          };

          const saveResult = await saveProperty('NC', property);
          recordsFound++;
          if (saveResult === 'new') newRecords++;
          if (saveResult === 'updated') updatedRecords++;
        }

        // Be respectful - wait between searches
        await delay(2000 + Math.random() * 2000);

      } catch (error) {
        const errMsg = `Error searching ${lastName}: ${error instanceof Error ? error.message : 'Unknown'}`;
        console.error(`[NC Scraper] ${errMsg}`);
        errors.push(errMsg);
      }
    }

    await completeScrapeLog(log.id, {
      recordsFound,
      newRecords,
      updatedRecords,
    });

    return {
      success: true,
      recordsFound,
      newRecords,
      updatedRecords,
      errors: errors.length > 0 ? errors.join('; ') : undefined,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[NC Scraper] Fatal error:', errorMessage);
    await failScrapeLog(log.id, errorMessage);

    return {
      success: false,
      recordsFound: 0,
      newRecords: 0,
      updatedRecords: 0,
      errors: errorMessage,
    };

  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

async function searchNCCash(page: Page, lastName: string, maxResults: number): Promise<NCPropertyResult[]> {
  const results: NCPropertyResult[] = [];

  // Navigate to search page
  await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });

  // Wait for the form to load
  await page.waitForSelector('#lastName', { timeout: 10000 });

  // Clear and fill the last name field
  await page.click('#lastName', { clickCount: 3 });
  await page.type('#lastName', lastName, { delay: 50 });

  // Wait a moment for any validation
  await delay(500);

  // Check if Turnstile challenge is present and wait for it
  const turnstileFrame = await page.$('iframe[src*="turnstile"]');
  if (turnstileFrame) {
    console.log('[NC Scraper] Turnstile CAPTCHA detected, waiting...');
    // Wait for the turnstile to complete (it usually auto-completes for non-bots)
    await delay(3000);
  }

  // Click the search button
  const searchButton = await page.$('#btn-turnstile');
  if (!searchButton) {
    throw new Error('Search button not found');
  }

  await searchButton.click();

  // Wait for results to load
  await page.waitForFunction(
    () => {
      // Check if results table exists or "no results" message appears
      const table = document.querySelector('table.table');
      const noResults = document.body.textContent?.includes('No properties found');
      return table || noResults;
    },
    { timeout: 15000 }
  ).catch(() => {
    console.log('[NC Scraper] Timeout waiting for results, taking screenshot...');
  });

  // Give extra time for Angular to render
  await delay(2000);

  // Check for no results
  const pageContent = await page.content();
  if (pageContent.includes('No properties found') || pageContent.includes('0 results')) {
    console.log(`[NC Scraper] No results found for ${lastName}`);
    return results;
  }

  // Extract results from the page
  const extractedResults = await page.evaluate(() => {
    const items: Array<{
      ownerName: string;
      propertyId: string;
      propertyType: string;
      holderName: string;
      reportedValue: string;
      city?: string;
      state?: string;
      zipCode?: string;
    }> = [];

    // Look for result rows - NC Cash uses a table with class "table"
    const rows = document.querySelectorAll('table.table tbody tr, .property-item, .claim-row, [class*="result-row"]');

    rows.forEach((row) => {
      // Try to extract data from table cells
      const cells = row.querySelectorAll('td');
      if (cells.length >= 4) {
        // Typical structure: Owner Name, Property Type, Holder, Value
        const ownerName = cells[0]?.textContent?.trim() || '';
        const propertyType = cells[1]?.textContent?.trim() || '';
        const holderName = cells[2]?.textContent?.trim() || '';
        const valueText = cells[3]?.textContent?.trim() || '0';

        // Extract property ID from any data attributes or links
        const link = row.querySelector('a[href*="property"], a[href*="claim"]');
        const propertyId = link?.getAttribute('href')?.match(/\d+/)?.[0] ||
                          row.getAttribute('data-property-id') ||
                          `NC-${Date.now()}-${items.length}`;

        // Try to extract location info
        const addressText = row.textContent || '';
        const cityMatch = addressText.match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)?),?\s*NC/);
        const zipMatch = addressText.match(/\b(\d{5})\b/);

        items.push({
          ownerName,
          propertyId,
          propertyType,
          holderName,
          reportedValue: valueText.replace(/[^0-9.]/g, ''),
          city: cityMatch?.[1],
          state: 'NC',
          zipCode: zipMatch?.[1],
        });
      }
    });

    // Also try card-based layout (some Angular apps use cards)
    if (items.length === 0) {
      const cards = document.querySelectorAll('.card, .property-card, [class*="claim-card"]');
      cards.forEach((card) => {
        const text = card.textContent || '';
        const nameMatch = text.match(/Owner:\s*([^\n]+)|([A-Z]+,\s*[A-Z]+)/);
        const valueMatch = text.match(/\$[\d,]+\.?\d*/);
        const holderMatch = text.match(/Holder:\s*([^\n]+)/);
        const typeMatch = text.match(/Type:\s*([^\n]+)/);

        if (nameMatch) {
          items.push({
            ownerName: (nameMatch[1] || nameMatch[2])?.trim() || 'Unknown',
            propertyId: `NC-${Date.now()}-${items.length}`,
            propertyType: typeMatch?.[1]?.trim() || 'Unknown',
            holderName: holderMatch?.[1]?.trim() || 'Unknown',
            reportedValue: valueMatch?.[0]?.replace(/[^0-9.]/g, '') || '0',
          });
        }
      });
    }

    return items;
  });

  // Build result objects with source URLs
  for (const item of extractedResults.slice(0, maxResults)) {
    results.push({
      ownerName: item.ownerName,
      propertyId: item.propertyId,
      propertyType: item.propertyType,
      holderName: item.holderName,
      reportedValue: parseFloat(item.reportedValue) || 0,
      city: item.city,
      state: item.state,
      zipCode: item.zipCode,
      sourceUrl: `${SEARCH_URL}?lastName=${encodeURIComponent(lastName)}&propertyId=${item.propertyId}`,
    });
  }

  // Check for pagination and get more results if available
  const hasNextPage = await page.$('.pagination .next:not(.disabled), [aria-label="Next"]');
  if (hasNextPage && results.length < maxResults) {
    // Could implement pagination here for more results
    console.log('[NC Scraper] More pages available but stopping at first page');
  }

  return results;
}

function mapPropertyType(type: string): ScrapedProperty['propertyType'] {
  const typeMap: Record<string, ScrapedProperty['propertyType']> = {
    'checking': 'cash',
    'savings': 'cash',
    'cash': 'cash',
    'stock': 'stock',
    'shares': 'stock',
    'dividend': 'dividends',
    'insurance': 'insurance',
    'life insurance': 'insurance',
    'wages': 'wages',
    'payroll': 'wages',
    'refund': 'refunds',
    'safe deposit': 'safe_deposit',
  };

  const lowerType = type.toLowerCase();
  for (const [key, value] of Object.entries(typeMap)) {
    if (lowerType.includes(key)) {
      return value;
    }
  }
  return 'other';
}

// Export a function to run the scraper directly for testing
export async function testNCRealScraper() {
  console.log('Running NC Real Scraper test...');
  const result = await scrapeNCReal({
    headless: false, // Set to false to see the browser
    maxNames: 1,
    maxResultsPerName: 10,
  });
  console.log('Result:', result);
  return result;
}
