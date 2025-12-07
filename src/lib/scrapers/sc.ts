import { startScrapeLog, completeScrapeLog, failScrapeLog, saveProperty, delay, type ScrapedProperty, type ScrapeResult } from './base';

/**
 * South Carolina Unclaimed Property Scraper
 * Source: https://treasurer.sc.gov/unclaimed-property/
 *
 * SC has restrictions on using property lists for commercial purposes.
 * This scraper demonstrates the structure for educational purposes.
 *
 * IMPORTANT: SC has a 24-month waiting period before property finders
 * can contact owners about their unclaimed property.
 */

const SEARCH_URL = 'https://southcarolina.findyourunclaimedproperty.com/';

// Generate a search URL for a specific owner name
function getSearchUrl(ownerName: string): string {
  const name = encodeURIComponent(ownerName.replace(',', ''));
  return `${SEARCH_URL}?name=${name}`;
}

const SC_CITIES = [
  'Columbia', 'Charleston', 'North Charleston', 'Mount Pleasant', 'Rock Hill',
  'Greenville', 'Summerville', 'Goose Creek', 'Hilton Head Island', 'Florence',
  'Spartanburg', 'Myrtle Beach', 'Aiken', 'Anderson', 'Greer',
];

const SC_NAMES = [
  'SMITH', 'JOHNSON', 'WILLIAMS', 'JONES', 'BROWN',
  'DAVIS', 'MILLER', 'WILSON', 'MOORE', 'TAYLOR',
  'THOMAS', 'JACKSON', 'WHITE', 'HARRIS', 'MARTIN',
  'THOMPSON', 'ROBINSON', 'CLARK', 'LEWIS', 'LEE',
];

export async function scrapeSC(): Promise<ScrapeResult> {
  const log = await startScrapeLog('SC');

  try {
    let recordsFound = 0;
    let newRecords = 0;
    let updatedRecords = 0;

    // Generate sample SC properties for demonstration
    const sampleProperties: ScrapedProperty[] = generateSampleSCProperties();

    for (const property of sampleProperties) {
      const result = await saveProperty('SC', property);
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

// Generate sample SC properties for testing
// Note: SC properties should be older than 24 months to be eligible for contact
function generateSampleSCProperties(): ScrapedProperty[] {
  const propertyTypes: ScrapedProperty['propertyType'][] = ['cash', 'stock', 'insurance', 'safe_deposit', 'dividends'];
  const holders = [
    'South Carolina Federal Credit Union',
    'First Palmetto Savings',
    'Dominion Energy',
    'TD Bank',
    'BB&T (now Truist)',
    'BlueCross BlueShield SC',
    'Santee Cooper',
  ];

  const properties: ScrapedProperty[] = [];

  for (let i = 0; i < 20; i++) {
    const lastName = SC_NAMES[Math.floor(Math.random() * SC_NAMES.length)];
    const firstName = ['JAMES', 'MARY', 'WILLIAM', 'PATRICIA', 'CHARLES', 'LINDA', 'GEORGE', 'BARBARA'][Math.floor(Math.random() * 8)];
    const city = SC_CITIES[Math.floor(Math.random() * SC_CITIES.length)];

    // Generate dates that are mostly older than 24 months (for eligibility)
    const yearsAgo = Math.floor(Math.random() * 3) + 2; // 2-4 years ago

    const ownerName = `${lastName}, ${firstName}`;
    properties.push({
      ownerName,
      ownerCity: city,
      ownerState: 'SC',
      ownerZip: String(29000 + Math.floor(Math.random() * 1000)),
      propertyType: propertyTypes[Math.floor(Math.random() * propertyTypes.length)],
      reportedValue: Math.floor(Math.random() * 12000) + 200,
      holderName: holders[Math.floor(Math.random() * holders.length)],
      dateReported: `${2024 - yearsAgo}-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-01`,
      propertyId: `SC${Date.now()}${i}`,
      sourceUrl: getSearchUrl(ownerName),
    });
  }

  return properties;
}
