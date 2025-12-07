/**
 * Search for a specific surname on NC Cash
 */

import puppeteer from 'puppeteer';

const searchName = process.argv[2] || 'HONEYCUTT';

async function search() {
  console.log(`Searching for: ${searchName}\n`);

  const browser = await puppeteer.connect({ browserURL: 'http://localhost:9222' });
  const pages = await browser.pages();
  const page = pages.find(p => p.url().includes('nccash.gov')) || pages[0];

  console.log('Connected to:', page.url());

  // Clear and enter new search
  await page.evaluate(() => {
    const input = document.querySelector('input[name="lastName"]') as HTMLInputElement;
    if (input) {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  await page.type('input[name="lastName"]', searchName, { delay: 50 });

  // Click search button
  await page.evaluate(() => {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (btn.textContent?.includes('Search')) {
        (btn as HTMLElement).click();
        break;
      }
    }
  });

  console.log('Search submitted, waiting for results...');
  await new Promise(r => setTimeout(r, 3000));

  // Check for CAPTCHA or results
  const status = await page.evaluate(() => {
    const text = document.body.innerText;
    if (text.includes('verifying') || text.includes('Checking')) {
      return 'captcha';
    }
    const match = text.match(/Showing.*of\s+(\d+)/);
    if (match) {
      return `results:${match[1]}`;
    }
    return 'unknown';
  });

  if (status === 'captcha') {
    console.log('\nCAPTCHA detected - please solve it, then run the extract script');
  } else if (status.startsWith('results:')) {
    console.log(`\nFound ${status.split(':')[1]} results!`);
    console.log('Ready to extract. Run: npx tsx scripts/nc-full-extract.ts');
  } else {
    console.log('\nStatus unknown - check browser');
  }

  browser.disconnect();
}

search().catch(console.error);
