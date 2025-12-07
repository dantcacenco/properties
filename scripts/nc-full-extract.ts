/**
 * Full NC Cash extractor with pagination and data cleaning
 */

import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

function cleanField(text: string): string {
  // Remove label prefixes like "Owner Name:", "Address:", etc.
  return text
    .replace(/^Owner Name:\s*/i, '')
    .replace(/^Co-Owner Name:\s*/i, '')
    .replace(/^Owner Relation:\s*/i, '')
    .replace(/^Address:\s*/i, '')
    .replace(/^Amount:\s*/i, '')
    .replace(/^Reported By:\s*/i, '')
    .replace(/^Property ID:\s*/i, '')
    .trim();
}

async function extractAll() {
  console.log('Connecting to browser...\n');

  const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
  const pages = await browser.pages();
  const page = pages.find(p => p.url().includes('nccash.gov')) || pages[0];

  if (!page) {
    console.log('No NC Cash page found!');
    return;
  }

  console.log('Connected to:', page.url());

  const allResults: any[] = [];
  let pageNum = 1;
  let hasMore = true;

  while (hasMore) {
    console.log(`\nExtracting page ${pageNum}...`);

    const results = await page.evaluate(() => {
      const data: any[] = [];
      const rows = document.querySelectorAll('table tbody tr');

      rows.forEach((row) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 7) {
          if (row.textContent?.includes('No properties')) return;

          const ownerName = cells[1]?.textContent?.trim() || '';
          const coOwnerName = cells[2]?.textContent?.trim() || '';
          const ownerRelation = cells[3]?.textContent?.trim() || '';
          const address = cells[4]?.textContent?.trim() || '';
          const amountText = cells[5]?.textContent?.trim() || '';
          const reportedBy = cells[6]?.textContent?.trim() || '';
          const propertyId = cells[7]?.textContent?.trim() || '';

          if (ownerName && ownerName.length > 5) {
            data.push({
              ownerName,
              coOwnerName,
              ownerRelation,
              address,
              amountText,
              reportedBy,
              propertyId,
            });
          }
        }
      });

      return data;
    });

    // Clean the data
    const cleaned = results.map(r => {
      const owner = cleanField(r.ownerName);
      const amtText = cleanField(r.amountText);
      let amount = 0;
      let isOverHundred = false;

      if (amtText.toLowerCase().includes('over')) {
        isOverHundred = true;
        amount = 100;
      } else {
        amount = parseFloat(amtText.replace(/[$,]/g, '')) || 0;
      }

      return {
        ownerName: owner,
        coOwnerName: cleanField(r.coOwnerName) || null,
        ownerRelation: cleanField(r.ownerRelation),
        address: cleanField(r.address),
        amount,
        isOverHundred,
        amountDisplay: amtText,
        reportedBy: cleanField(r.reportedBy),
        propertyId: cleanField(r.propertyId),
        state: 'NC',
        sourceUrl: `https://unclaimed.nccash.gov/app/claim-search?propertyId=${cleanField(r.propertyId)}`,
      };
    });

    console.log(`  Found ${cleaned.length} properties on this page`);

    if (cleaned.length > 0) {
      allResults.push(...cleaned);

      // Show a sample
      if (pageNum === 1) {
        console.log('\nSample entries:');
        cleaned.slice(0, 3).forEach((r, i) => {
          console.log(`  ${i+1}. ${r.ownerName}`);
          console.log(`     ${r.address}`);
          console.log(`     ${r.amountDisplay} | ${r.reportedBy} | ID: ${r.propertyId}`);
        });
      }
    }

    // Check for next page and click it
    const hasNextPage = await page.evaluate(() => {
      const links = document.querySelectorAll('a');
      for (const link of links) {
        const text = link.textContent?.trim();
        if (text === 'Next' && !link.classList.contains('disabled') && !link.parentElement?.classList.contains('disabled')) {
          (link as HTMLElement).click();
          return true;
        }
      }
      return false;
    });

    if (hasNextPage && pageNum < 50) { // Limit to 50 pages (1000 results)
      console.log('  Going to next page...');
      // Wait for new results to load
      await new Promise(r => setTimeout(r, 2500));
      pageNum++;
    } else {
      hasMore = false;
    }
  }

  console.log(`\n========================================`);
  console.log(`Total extracted: ${allResults.length} properties`);
  console.log(`========================================\n`);

  // Save results
  const resultsDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().split('T')[0];
  const filepath = path.join(resultsDir, `nc-full-${timestamp}.json`);
  fs.writeFileSync(filepath, JSON.stringify(allResults, null, 2));
  console.log(`Saved to: ${filepath}`);

  // Summary stats
  const totalKnown = allResults.filter(r => !r.isOverHundred).reduce((s, r) => s + r.amount, 0);
  const overHundred = allResults.filter(r => r.isOverHundred).length;

  console.log('\nSummary:');
  console.log(`  Properties with exact amounts: ${allResults.length - overHundred}`);
  console.log(`  Properties over $100: ${overHundred}`);
  console.log(`  Total known value: $${totalKnown.toFixed(2)}`);
  console.log(`  Est. total value (assuming $150 avg for over-100): $${(totalKnown + overHundred * 150).toFixed(2)}`);

  browser.disconnect();
  console.log('\nDone! Browser still running.');
}

extractAll().catch(console.error);
