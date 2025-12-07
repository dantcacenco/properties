/**
 * Search NC Cash and extract results in one go
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';

puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';
const USER_DATA_DIR = path.join(process.cwd(), 'data', 'browser-session');

const searchName = process.argv[2] || 'SMITH';

async function searchAndExtract() {
  console.log(`\nSearching NC Cash for: "${searchName}"\n`);

  const browser = await puppeteer.launch({
    headless: false,
    userDataDir: USER_DATA_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1400, height: 900 },
  });

  const page = await browser.newPage();

  try {
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for form
    await page.waitForSelector('#lastName', { timeout: 10000 });
    console.log('Page loaded...');

    // Clear and fill search
    await page.click('#lastName', { clickCount: 3 });
    await page.type('#lastName', searchName, { delay: 30 });

    // Screenshot before search
    await page.screenshot({ path: '/tmp/nc-before-search.png' });

    // Click search button
    console.log('Clicking search...');
    await page.click('#btn-turnstile');

    // Wait for results to load (look for table rows or loading to finish)
    console.log('Waiting for results...');
    await new Promise(r => setTimeout(r, 8000));

    // Screenshot after search
    await page.screenshot({ path: '/tmp/nc-after-search.png', fullPage: true });
    console.log('Screenshot saved: /tmp/nc-after-search.png\n');

    // Check if still verifying
    const pageText = await page.evaluate(() => document.body.innerText);
    if (pageText.includes('Please wait while we verify')) {
      console.log('Still verifying browser - CAPTCHA may be needed.');
      console.log('Check the browser window and solve it manually.');
      console.log('Waiting 30 seconds...');
      await new Promise(r => setTimeout(r, 30000));
    }

    // Extract results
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
              state: 'NC',
              searchTerm: (document.querySelector('#lastName') as HTMLInputElement)?.value || '',
              scrapedAt: new Date().toISOString(),
            });
          }
        }
      });

      return data;
    });

    console.log(`Found ${results.length} properties:\n`);

    if (results.length === 0) {
      console.log('No results found. Check /tmp/nc-after-search.png');
    } else {
      results.slice(0, 20).forEach((r, i) => {
        console.log(`${i + 1}. ${r.ownerName}`);
        console.log(`   Type: ${r.propertyType} | Value: $${r.value}`);
      });

      if (results.length > 20) {
        console.log(`\n... and ${results.length - 20} more`);
      }

      // Save results
      const resultsDir = path.join(process.cwd(), 'data', 'scraped');
      if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
      }
      const filename = `nc-${searchName.toLowerCase()}-${Date.now()}.json`;
      const filepath = path.join(resultsDir, filename);
      fs.writeFileSync(filepath, JSON.stringify(results, null, 2));
      console.log(`\nResults saved to: ${filepath}`);
    }

    console.log('\nBrowser closing in 5 seconds...');
    await new Promise(r => setTimeout(r, 5000));

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: '/tmp/nc-error.png', fullPage: true });
  } finally {
    await browser.close();
  }
}

searchAndExtract();
