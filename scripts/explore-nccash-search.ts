/**
 * Script to explore NC Cash search functionality
 * Run with: npx tsx scripts/explore-nccash-search.ts
 */

import puppeteer from 'puppeteer';

async function exploreNCCashSearch() {
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  // Set a realistic user agent
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

  try {
    // Go to NC Cash search page
    console.log('Navigating to NC Cash search...');
    await page.goto('https://unclaimed.nccash.com/app/claim-search', {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    // Get page title
    const title = await page.title();
    console.log('Page title:', title);
    console.log('Current URL:', page.url());

    // Take a screenshot
    await page.screenshot({ path: '/tmp/nccash-search.png', fullPage: true });
    console.log('Screenshot saved to /tmp/nccash-search.png');

    // Wait for the page to fully load
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Get all form elements
    console.log('\nLooking for form elements...');

    const formElements = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
      return inputs.map(el => ({
        tagName: el.tagName,
        id: el.id,
        name: el.name,
        type: (el as HTMLInputElement).type || '',
        placeholder: (el as HTMLInputElement).placeholder || '',
        className: el.className,
        value: (el as HTMLInputElement).value || '',
      }));
    });
    console.log('Form elements:', JSON.stringify(formElements, null, 2));

    // Get all buttons
    const buttons = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button, input[type="submit"], a.btn'));
      return btns.map(el => ({
        tagName: el.tagName,
        text: el.textContent?.trim() || '',
        id: el.id,
        className: el.className,
        type: (el as HTMLButtonElement).type || '',
      }));
    });
    console.log('Buttons:', JSON.stringify(buttons, null, 2));

    // Try to do a search for "SMITH"
    console.log('\nAttempting to search for "SMITH"...');

    // Look for the name input field
    const nameInput = await page.$('input[name*="name"], input[id*="name"], input[placeholder*="name" i], input[type="text"]');
    if (nameInput) {
      await nameInput.type('SMITH', { delay: 50 });
      console.log('Typed "SMITH" into name field');

      // Look for search button
      const searchBtn = await page.$('button[type="submit"], input[type="submit"], button:has-text("Search"), button.search');
      if (searchBtn) {
        console.log('Found search button, clicking...');
        await searchBtn.click();

        // Wait for results
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
        await new Promise(resolve => setTimeout(resolve, 3000));

        console.log('After search URL:', page.url());

        // Take screenshot of results
        await page.screenshot({ path: '/tmp/nccash-results.png', fullPage: true });
        console.log('Results screenshot saved to /tmp/nccash-results.png');

        // Look for result items
        const results = await page.evaluate(() => {
          // Try to find result rows/items
          const rows = document.querySelectorAll('table tr, .result-item, .claim-item, [class*="result"], [class*="claim"]');
          return Array.from(rows).slice(0, 10).map(row => ({
            className: row.className,
            text: row.textContent?.substring(0, 200),
          }));
        });
        console.log('Result items found:', results.length);
        console.log('Sample results:', JSON.stringify(results.slice(0, 3), null, 2));

        // Look for links to individual property details
        const propertyLinks = await page.evaluate(() => {
          const links = Array.from(document.querySelectorAll('a'));
          return links
            .filter(a => a.href.includes('claim') || a.href.includes('property') || a.href.includes('detail'))
            .slice(0, 10)
            .map(a => ({
              text: a.textContent?.trim().substring(0, 50),
              href: a.href,
            }));
        });
        console.log('Property links:', JSON.stringify(propertyLinks, null, 2));
      }
    } else {
      console.log('Could not find name input field');

      // Print page HTML structure for debugging
      const html = await page.content();
      console.log('Page HTML preview:', html.substring(0, 2000));
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: '/tmp/nccash-error.png', fullPage: true });
  } finally {
    await browser.close();
  }
}

exploreNCCashSearch();
