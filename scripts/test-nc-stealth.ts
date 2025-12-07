/**
 * Test NC scraper with stealth mode to bypass bot detection
 * Run with: npx tsx scripts/test-nc-stealth.ts
 */

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

// Add stealth plugin
puppeteer.use(StealthPlugin());

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

async function testStealthScrape() {
  console.log('=== NC Cash Stealth Scraper Test ===\n');

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
    ],
  });

  const page = await browser.newPage();

  // Set realistic viewport
  await page.setViewport({ width: 1366, height: 768 });

  // Set extra headers to look more like a real browser
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  });

  try {
    console.log('1. Navigating to NC Cash search page (stealth mode)...');
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 45000 });
    console.log('   Current URL:', page.url());

    // Wait for page to fully load
    await new Promise(r => setTimeout(r, 3000));

    // Check if we're blocked
    const pageContent = await page.content();
    if (pageContent.includes('blocked') || pageContent.includes('Access denied')) {
      console.log('   ERROR: Access blocked');
      await page.screenshot({ path: '/tmp/nc-stealth-blocked.png', fullPage: true });
      return;
    }

    // Wait for form
    console.log('2. Waiting for search form...');
    await page.waitForSelector('#lastName', { timeout: 15000 });
    console.log('   Form loaded!');

    // Screenshot before entering data
    await page.screenshot({ path: '/tmp/nc-stealth-1-form.png', fullPage: true });

    // Fill in search slowly like a human
    console.log('3. Entering search term "SMITH" slowly...');
    await page.click('#lastName');
    await new Promise(r => setTimeout(r, 500));

    // Type each character with random delays
    for (const char of 'SMITH') {
      await page.type('#lastName', char);
      await new Promise(r => setTimeout(r, 100 + Math.random() * 150));
    }

    // Wait and check for Turnstile
    console.log('4. Waiting for Turnstile to auto-resolve...');
    await new Promise(r => setTimeout(r, 5000));

    // Check if turnstile resolved
    const turnstileResponse = await page.$eval('input[name="cf-turnstile-response"]', (el: HTMLInputElement) => el.value).catch(() => '');
    console.log('   Turnstile response:', turnstileResponse ? 'Received (length: ' + turnstileResponse.length + ')' : 'Empty');

    // Screenshot before clicking search
    await page.screenshot({ path: '/tmp/nc-stealth-2-before-search.png', fullPage: true });

    // Click search button
    console.log('5. Clicking search button...');
    await page.click('#btn-turnstile');

    // Wait for navigation or results
    console.log('6. Waiting for results...');
    await new Promise(r => setTimeout(r, 8000));

    // Screenshot after search
    await page.screenshot({ path: '/tmp/nc-stealth-3-results.png', fullPage: true });
    console.log('   Screenshots saved to /tmp/nc-stealth-*.png');

    // Check what we got
    const resultsText = await page.evaluate(() => document.body.innerText);

    if (resultsText.includes('verify') || resultsText.includes('check the box')) {
      console.log('\n   Still seeing CAPTCHA challenge');
    } else if (resultsText.includes('No properties')) {
      console.log('\n   Search completed but no results (may need different name)');
    } else {
      // Try to extract results
      const tableRows = await page.$$eval('table tbody tr', rows =>
        rows.slice(0, 10).map(row => {
          const cells = row.querySelectorAll('td');
          return Array.from(cells).map(c => c.textContent?.trim()).join(' | ');
        })
      );

      if (tableRows.length > 0 && !tableRows[0].includes('No properties')) {
        console.log('\n   === REAL RESULTS FOUND ===');
        tableRows.forEach((row, i) => console.log(`   ${i + 1}. ${row}`));
      } else {
        console.log('\n   No table data found');
        console.log('   Page text preview:', resultsText.substring(0, 500));
      }
    }

    console.log('\n7. Final URL:', page.url());

  } catch (error) {
    console.error('\nError:', error);
    await page.screenshot({ path: '/tmp/nc-stealth-error.png', fullPage: true });
  } finally {
    await browser.close();
    console.log('\n=== Test Complete ===');
  }
}

testStealthScrape();
