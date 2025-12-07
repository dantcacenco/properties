/**
 * Extract results from NC Cash - uses saved session
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

async function extract() {
  console.log('Opening browser with saved session...\n');

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1400, height: 900 },
  });

  const page = await browser.newPage();

  try {
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait a moment for any dynamic content
    await new Promise(r => setTimeout(r, 3000));

    // Take screenshot
    await page.screenshot({ path: '/tmp/nc-current-page.png', fullPage: true });
    console.log('Screenshot saved: /tmp/nc-current-page.png\n');

    // Extract all results from table
    const results = await page.evaluate(() => {
      const data: any[] = [];
      const rows = document.querySelectorAll('table tbody tr');

      rows.forEach((row, idx) => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 4) {
          const text = row.textContent || '';
          if (text.includes('No properties to display')) return;

          const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');

          let value = 0;
          let ownerName = '';
          let propertyType = '';
          let holderName = '';

          cellTexts.forEach((t) => {
            if (t.match(/^\$?[\d,]+\.?\d*$/) || t.includes('$')) {
              const num = parseFloat(t.replace(/[$,]/g, ''));
              if (!isNaN(num) && num > value) value = num;
            } else if (t.length > 2 && !ownerName && !t.match(/^[\d.]+$/)) {
              ownerName = t;
            } else if (t.length > 2 && ownerName && !propertyType) {
              propertyType = t;
            } else if (t.length > 2 && propertyType && !holderName) {
              holderName = t;
            }
          });

          const checkbox = row.querySelector('input[type="checkbox"]');
          const propertyId = checkbox?.getAttribute('value') ||
                            checkbox?.id ||
                            `NC-${Date.now()}-${idx}`;

          if (ownerName) {
            data.push({
              ownerName,
              propertyType: propertyType || 'Unknown',
              holderName: holderName || 'Unknown',
              value,
              propertyId,
              rawCells: cellTexts,
            });
          }
        }
      });

      return data;
    });

    console.log(`Found ${results.length} properties:\n`);

    if (results.length === 0) {
      console.log('No results in table. The page might need a search first.');
      console.log('Check screenshot at /tmp/nc-current-page.png');
    } else {
      results.forEach((r, i) => {
        console.log(`${i + 1}. ${r.ownerName}`);
        console.log(`   Type: ${r.propertyType}`);
        console.log(`   Holder: ${r.holderName}`);
        console.log(`   Value: $${r.value}`);
        console.log('');
      });

      // Save results
      const resultsDir = path.join(process.cwd(), 'data', 'scraped');
      if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
      }
      const filename = `nc-results-${Date.now()}.json`;
      const filepath = path.join(resultsDir, filename);
      fs.writeFileSync(filepath, JSON.stringify(results, null, 2));
      console.log(`Results saved to: ${filepath}`);
    }

    // Keep browser open briefly
    console.log('\nBrowser closing in 5 seconds...');
    await new Promise(r => setTimeout(r, 5000));

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: '/tmp/nc-error.png', fullPage: true });
  } finally {
    await browser.close();
  }
}

extract();
