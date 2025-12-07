/**
 * Properly extract NC Cash results from running browser
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

async function extractProperly() {
  const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
  const pages = await browser.pages();
  const page = pages.find(p => p.url().includes('nccash.gov')) || pages[0];

  console.log('Extracting from:', page.url());

  const results = await page.evaluate(() => {
    const data: any[] = [];
    const rows = document.querySelectorAll('table tbody tr');

    rows.forEach((row) => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 7) {
        // Skip 'no results' rows
        if (row.textContent?.includes('No properties')) return;

        // Column indices based on table structure:
        // 0: Action (CLAIM button)
        // 1: Owner Name
        // 2: Co-Owner Name
        // 3: Owner Relation
        // 4: Address
        // 5: Amount
        // 6: Reported By
        // 7: Property ID

        const ownerName = cells[1]?.textContent?.trim() || '';
        const coOwnerName = cells[2]?.textContent?.trim() || '';
        const ownerRelation = cells[3]?.textContent?.trim() || '';
        const address = cells[4]?.textContent?.trim() || '';
        const amountText = cells[5]?.textContent?.trim() || '';
        const reportedBy = cells[6]?.textContent?.trim() || '';
        const propertyId = cells[7]?.textContent?.trim() || '';

        // Parse amount
        let amount = 0;
        let isOverHundred = false;
        if (amountText.includes('OVER')) {
          isOverHundred = true;
          amount = 100;
        } else {
          amount = parseFloat(amountText.replace(/[$,]/g, '')) || 0;
        }

        if (ownerName && ownerName.length > 1) {
          data.push({
            ownerName,
            coOwnerName: coOwnerName || null,
            ownerRelation,
            address,
            amount,
            isOverHundred,
            amountText,
            reportedBy,
            propertyId,
            state: 'NC',
            sourceUrl: 'https://unclaimed.nccash.gov/app/claim-search',
            scrapedAt: new Date().toISOString(),
          });
        }
      }
    });

    return data;
  });

  console.log(`\nExtracted ${results.length} properties:\n`);

  // Show first 10
  results.slice(0, 10).forEach((r, i) => {
    console.log(`${i+1}. ${r.ownerName}${r.coOwnerName ? ' / ' + r.coOwnerName : ''}`);
    console.log(`   ${r.ownerRelation} | ${r.amountText} | ${r.reportedBy}`);
    console.log(`   ${r.address}`);
    console.log(`   ID: ${r.propertyId}`);
    console.log('');
  });

  if (results.length > 10) {
    console.log(`... and ${results.length - 10} more\n`);
  }

  // Save
  const resultsDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }
  const filepath = path.join(resultsDir, `nc-smith-${Date.now()}.json`);
  fs.writeFileSync(filepath, JSON.stringify(results, null, 2));
  console.log(`Saved to: ${filepath}`);

  // Summary
  const total = results.reduce((sum, r) => sum + r.amount, 0);
  const overHundred = results.filter(r => r.isOverHundred).length;
  console.log('\nSummary:');
  console.log(`  Total properties: ${results.length}`);
  console.log(`  Properties over $100: ${overHundred}`);
  console.log(`  Known value total: $${total.toFixed(2)}`);

  browser.disconnect();
}

extractProperly().catch(console.error);
