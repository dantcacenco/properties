/**
 * Test script for real NC scraper
 * Run with: npx tsx scripts/test-nc-real.ts
 */

import puppeteer from 'puppeteer';

const SEARCH_URL = 'https://unclaimed.nccash.gov/app/claim-search';

async function testRealScrape() {
  console.log('=== NC Cash Real Scraper Test ===\n');

  const browser = await puppeteer.launch({
    headless: true,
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

  try {
    console.log('1. Navigating to NC Cash search page...');
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    console.log('   Current URL:', page.url());

    // Wait for form
    console.log('2. Waiting for search form...');
    await page.waitForSelector('#lastName', { timeout: 10000 });
    console.log('   Form loaded!');

    // Fill in search
    console.log('3. Searching for "SMITH"...');
    await page.type('#lastName', 'SMITH', { delay: 100 });

    // Wait a moment
    await new Promise(r => setTimeout(r, 1000));

    // Take screenshot before search
    await page.screenshot({ path: '/tmp/nc-before-search.png', fullPage: true });
    console.log('   Screenshot: /tmp/nc-before-search.png');

    // Check for Turnstile
    const turnstilePresent = await page.$('iframe[src*="turnstile"]');
    if (turnstilePresent) {
      console.log('   Turnstile CAPTCHA detected, waiting for it to resolve...');
      await new Promise(r => setTimeout(r, 5000));
    }

    // Click search
    console.log('4. Clicking search button...');
    const searchBtn = await page.$('#btn-turnstile');
    if (searchBtn) {
      await searchBtn.click();
    } else {
      console.log('   ERROR: Search button not found!');
      const buttons = await page.$$eval('button', btns => btns.map(b => ({ text: b.textContent?.trim(), id: b.id })));
      console.log('   Available buttons:', buttons);
    }

    // Wait for results
    console.log('5. Waiting for results...');
    await new Promise(r => setTimeout(r, 5000));

    // Take screenshot after search
    await page.screenshot({ path: '/tmp/nc-after-search.png', fullPage: true });
    console.log('   Screenshot: /tmp/nc-after-search.png');

    // Check page content
    const pageText = await page.evaluate(() => document.body.innerText);

    // Check for error messages
    if (pageText.includes('blocked') || pageText.includes('captcha') || pageText.includes('verify')) {
      console.log('\n   WARNING: May have hit CAPTCHA or bot detection');
    }

    // Try to find results
    console.log('6. Extracting results...');

    // Get the HTML structure of results area
    const resultsHtml = await page.evaluate(() => {
      const main = document.querySelector('main, .main-content, .results, table');
      return main ? main.outerHTML.substring(0, 3000) : 'No main content found';
    });
    console.log('   Results HTML preview:', resultsHtml.substring(0, 500));

    // Try to extract table data
    const tableData = await page.evaluate(() => {
      const rows = document.querySelectorAll('table tbody tr');
      return Array.from(rows).slice(0, 5).map(row => {
        const cells = row.querySelectorAll('td');
        return Array.from(cells).map(cell => cell.textContent?.trim().substring(0, 50));
      });
    });

    if (tableData.length > 0) {
      console.log('\n   === REAL DATA FOUND ===');
      tableData.forEach((row, i) => {
        console.log(`   Row ${i + 1}:`, row);
      });
    } else {
      console.log('   No table rows found');

      // Try other selectors
      const anyResults = await page.evaluate(() => {
        const elements = document.querySelectorAll('[class*="result"], [class*="property"], [class*="claim"], .card');
        return Array.from(elements).slice(0, 3).map(el => ({
          class: el.className,
          text: el.textContent?.substring(0, 100),
        }));
      });
      console.log('   Alternative elements:', anyResults);
    }

    // Get current URL (might have changed after search)
    console.log('\n7. Final URL:', page.url());

  } catch (error) {
    console.error('\nError:', error);
    await page.screenshot({ path: '/tmp/nc-error.png', fullPage: true });
    console.log('Error screenshot: /tmp/nc-error.png');
  } finally {
    await browser.close();
    console.log('\n=== Test Complete ===');
  }
}

testRealScrape();
