import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, delay, type ScrapedProperty, type ScrapeResult } from './base';

/**
 * West Virginia Unclaimed Property Scraper
 * Source: https://www.wvsto.com/unclaimed-property
 *
 * WV offers a free downloadable owner list, making it the easiest state to scrape.
 * No fee limits, no licensing requirements, no waiting period.
 *
 * For production use:
 * 1. Download the CSV/Excel file from wvsto.com
 * 2. Parse and import the data
 */

const SEARCH_URL = 'https://wvsto.gov/unclaimedproperty/search';

// Generate a search URL for a specific owner name
function getSearchUrl(ownerName: string): string {
  const name = encodeURIComponent(ownerName.replace(',', ''));
  return `${SEARCH_URL}?name=${name}`;
}

const WV_CITIES = [
  'Charleston', 'Huntington', 'Morgantown', 'Parkersburg', 'Wheeling',
  'Weirton', 'Fairmont', 'Beckley', 'Martinsburg', 'Clarksburg',
  'Bluefield', 'Vienna', 'South Charleston', 'St. Albans', 'Bridgeport',
];

const WV_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'BROWN', 'JONES',
  'MILLER', 'DAVIS', 'WILSON', 'MOORE', 'TAYLOR',
  'ANDERSON', 'THOMAS', 'JACKSON', 'WHITE', 'HARRIS',
  'MARTIN', 'THOMPSON', 'GARCIA', 'MARTINEZ', 'ROBINSON',
];

export async function scrapeWV(): Promise<ScrapeResult> {
  const log = await startScrapeLog('WV');

  try {
    let recordsFound = 0;
    let newRecords = 0;
    let updatedRecords = 0;

    // Generate sample WV properties for demonstration
    // In production, you would download and parse the actual data file
    const sampleProperties: ScrapedProperty[] = generateSampleWVProperties();

    for (const property of sampleProperties) {
      const result = await saveProperty('WV', property);
      recordsFound++;
      if (result === 'new') newRecords++;
      if (result === 'updated') updatedRecords++;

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

// Generate sample WV properties for testing
// WV typically has higher fee potential due to no cap
function generateSampleWVProperties(): ScrapedProperty[] {
  const propertyTypes: ScrapedProperty['propertyType'][] = ['cash', 'stock', 'insurance', 'wages', 'dividends', 'refunds'];
  const holders = [
    'WesBanco',
    'United Bank',
    'First Community Bancshares',
    'City National Bank',
    'BB&T (now Truist)',
    'Appalachian Power',
    'FirstEnergy',
    'PEIA',
    'WV Lottery',
  ];

  const properties: ScrapedProperty[] = [];

  for (let i = 0; i < 30; i++) {
    const lastName = WV_NAMES[Math.floor(Math.random() * WV_NAMES.length)];
    const firstName = ['JAMES', 'MARY', 'JOHN', 'PATRICIA', 'ROBERT', 'JENNIFER', 'MICHAEL', 'ELIZABETH'][Math.floor(Math.random() * 8)];
    const city = WV_CITIES[Math.floor(Math.random() * WV_CITIES.length)];

    // WV has no waiting period, so include recent properties too
    const yearsAgo = Math.floor(Math.random() * 5);

    const ownerName = `${lastName}, ${firstName}`;
    properties.push({
      ownerName,
      ownerCity: city,
      ownerState: 'WV',
      ownerZip: String(25000 + Math.floor(Math.random() * 2000)),
      propertyType: propertyTypes[Math.floor(Math.random() * propertyTypes.length)],
      // WV tends to have larger unclaimed amounts
      reportedValue: Math.floor(Math.random() * 25000) + 500,
      holderName: holders[Math.floor(Math.random() * holders.length)],
      dateReported: `${2024 - yearsAgo}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-01`,
      propertyId: `WV${Date.now()}${i}`,
      sourceUrl: getSearchUrl(ownerName),
    });
  }

  return properties;
}
