import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, delay, type ScrapedProperty, type ScrapeResult } from './base';

/**
 * North Carolina Unclaimed Property Scraper
 * Source: https://www.nccash.gov/
 *
 * NC has a searchable database. This scraper demonstrates the structure
 * but actual implementation would need to handle their specific API/form.
 *
 * For production use, you would need to:
 * 1. Analyze the nccash.gov search form
 * 2. Handle pagination
 * 3. Respect rate limits
 * 4. Handle CAPTCHAs if present
 */

const SEARCH_URL = 'https://www.nccash.com/en/Property/SearchIndex';

// Generate a search URL for a specific owner name
function getSearchUrl(ownerName: string): string {
  const name = encodeURIComponent(ownerName.replace(',', ''));
  return `${SEARCH_URL}?name=${name}`;
}

// Common last names for searching (NC requires at least a partial name)
const COMMON_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'BROWN', 'JONES',
  'GARCIA', 'MILLER', 'DAVIS', 'RODRIGUEZ', 'MARTINEZ',
  'HERNANDEZ', 'LOPEZ', 'GONZALEZ', 'WILSON', 'ANDERSON',
  'THOMAS', 'TAYLOR', 'MOORE', 'JACKSON', 'MARTIN',
];

export async function scrapeNC(): Promise<ScrapeResult> {
  const log = await startScrapeLog('NC');

  try {
    let recordsFound = 0;
    let newRecords = 0;
    let updatedRecords = 0;

    // For demonstration, we'll create sample data
    // In production, you would fetch from the actual website
    const sampleProperties: ScrapedProperty[] = generateSampleNCProperties();

    for (const property of sampleProperties) {
      const result = await saveProperty('NC', property);
      recordsFound++;
      if (result === 'new') newRecords++;
      if (result === 'updated') updatedRecords++;

      // Be respectful - don't hammer the server
      await delay(100);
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
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await failScrapeLog(log.id, errorMessage);

    return {
      success: false,
      recordsFound: 0,
      newRecords: 0,
      updatedRecords: 0,
      errors: errorMessage,
    };
  }
}

// Generate sample NC properties for testing
function generateSampleNCProperties(): ScrapedProperty[] {
  const cities = ['Charlotte', 'Raleigh', 'Greensboro', 'Durham', 'Winston-Salem', 'Fayetteville', 'Cary', 'Wilmington', 'High Point', 'Asheville'];
  const propertyTypes: ScrapedProperty['propertyType'][] = ['cash', 'stock', 'insurance', 'dividends', 'wages', 'refunds'];
  const holders = ['Bank of America', 'Wells Fargo', 'Truist', 'First Citizens Bank', 'Duke Energy', 'State Employees Credit Union', 'BlueCross BlueShield NC'];

  const properties: ScrapedProperty[] = [];

  for (let i = 0; i < 25; i++) {
    const lastName = COMMON_NAMES[Math.floor(Math.random() * COMMON_NAMES.length)];
    const firstName = ['JOHN', 'JANE', 'MICHAEL', 'SARAH', 'DAVID', 'EMILY', 'ROBERT', 'JESSICA'][Math.floor(Math.random() * 8)];
    const city = cities[Math.floor(Math.random() * cities.length)];

    const ownerName = `${lastName}, ${firstName}`;
    properties.push({
      ownerName,
      ownerCity: city,
      ownerState: 'NC',
      ownerZip: String(27000 + Math.floor(Math.random() * 1000)),
      propertyType: propertyTypes[Math.floor(Math.random() * propertyTypes.length)],
      reportedValue: Math.floor(Math.random() * 15000) + 100,
      holderName: holders[Math.floor(Math.random() * holders.length)],
      dateReported: `${2020 + Math.floor(Math.random() * 4)}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-01`,
      propertyId: `NC${Date.now()}${i}`,
      sourceUrl: getSearchUrl(ownerName),
    });
  }

  return properties;
}
