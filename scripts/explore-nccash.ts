/**
 * Script to explore NC Cash website structure
 * Run with: npx tsx scripts/explore-nccash.ts
 */

import puppeteer from 'puppeteer';

async function exploreNCCash() {
  console.log('Launching browser...');
  const browser = await puppeteer.launch({
    headless: false, // Set to true for headless mode
    slowMo: 50, // Slow down to see what's happening
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  try {
    // Go to NC Cash homepage
    console.log('Navigating to NC Cash...');
    await page.goto('https://www.nccash.gov/', { waitUntil: 'networkidle2' });

    // Get page title
    const title = await page.title();
    console.log('Page title:', title);

    // Look for search form elements
    console.log('\nLooking for search form elements...');

    // Find all input fields
    const inputs = await page.$$eval('input', elements =>
      elements.map(el => ({
        id: el.id,
        name: el.name,
        type: el.type,
        placeholder: el.placeholder,
        className: el.className,
      }))
    );
    console.log('Input fields:', JSON.stringify(inputs, null, 2));

    // Find all buttons
    const buttons = await page.$$eval('button, input[type="submit"]', elements =>
      elements.map(el => ({
        text: el.textContent?.trim() || '',
        type: el.type,
        id: el.id,
        className: el.className,
      }))
    );
    console.log('Buttons:', JSON.stringify(buttons, null, 2));

    // Find links that might be search-related
    const searchLinks = await page.$$eval('a', elements =>
      elements
        .filter(el => {
          const text = el.textContent?.toLowerCase() || '';
          const href = el.href?.toLowerCase() || '';
          return text.includes('search') || href.includes('search') ||
                 text.includes('find') || text.includes('claim');
        })
        .map(el => ({
          text: el.textContent?.trim(),
          href: el.href,
        }))
    );
    console.log('Search-related links:', JSON.stringify(searchLinks, null, 2));

    // Try to find the search page
    console.log('\nLooking for search functionality...');

    // Check if there's a search link or button
    const searchNowLink = await page.$('a:has-text("Search"), a:has-text("SEARCH"), a[href*="search"]');
    if (searchNowLink) {
      const href = await searchNowLink.evaluate(el => el.href);
      console.log('Found search link:', href);

      // Navigate to search page
      await searchNowLink.click();
      await page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {});

      console.log('Current URL:', page.url());

      // Get the search form structure
      const searchForm = await page.$$eval('form', forms =>
        forms.map(form => ({
          action: form.action,
          method: form.method,
          id: form.id,
          className: form.className,
        }))
      );
      console.log('Forms on page:', JSON.stringify(searchForm, null, 2));
    }

    // Wait a bit to observe
    await new Promise(resolve => setTimeout(resolve, 5000));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
}

exploreNCCash();
