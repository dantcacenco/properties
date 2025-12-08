/**
 * Search NC Cash using Safari automation (bypasses CAPTCHA since Safari session is verified)
 *
 * Usage: npx tsx scripts/safari-nc-search.ts
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Wealthy Asheville family surnames
const WEALTHY_NAMES = [
  'CECIL', 'VANDERBILT', 'GROVE', 'SEELY',
  'REED', 'BAIRD', 'PATTON', 'MCDOWELL', 'PACK', 'WESTALL', 'VANCE',
  'THORNTON', 'MORRISON', 'BLACKWELL', 'RUTHERFORD', 'BRADFORD',
  'WELLINGTON', 'WORTHINGTON', 'PEMBERTON', 'KINGSTON', 'WINDSOR',
  'REYNOLDS', 'DAVIDSON', 'MONTGOMERY', 'FITZGERALD', 'HAMILTON',
  'MERRIMON', 'RANKIN', 'WEAVER', 'JUSTICE',
  'BILTMORE', 'ASHWORTH', 'PRESCOTT', 'HARTWELL', 'STERLING'
];

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function runAppleScript(script: string): string {
  try {
    return execSync(`osascript -e '${script.replace(/'/g, "'\"'\"'")}'`, { encoding: 'utf8' });
  } catch (error) {
    console.error('AppleScript error:', error);
    return '';
  }
}

async function searchInSafari(surname: string): Promise<void> {
  console.log(`\nSearching for: ${surname}`);

  // Focus Safari and navigate to search
  const navigateScript = `
    tell application "Safari"
      activate
      tell front window
        set URL of current tab to "https://unclaimed.nccash.gov/app/claim-search"
      end tell
    end tell
  `;
  runAppleScript(navigateScript);

  await delay(3000);

  // Fill in the search form using JavaScript injection
  const fillScript = `
    tell application "Safari"
      tell front document
        do JavaScript "
          document.querySelector('#lastName').value = '${surname}';
          document.querySelector('#lastName').dispatchEvent(new Event('input', { bubbles: true }));
        "
      end tell
    end tell
  `;
  runAppleScript(fillScript);

  await delay(500);

  // Click search button
  const clickScript = `
    tell application "Safari"
      tell front document
        do JavaScript "document.querySelector('#btn-turnstile').click();"
      end tell
    end tell
  `;
  runAppleScript(clickScript);

  await delay(5000);

  // Extract results
  const extractScript = `
    tell application "Safari"
      tell front document
        do JavaScript "
          (function() {
            const results = [];
            const rows = document.querySelectorAll('table tbody tr');
            rows.forEach((row, idx) => {
              const cells = row.querySelectorAll('td');
              if (cells.length >= 4) {
                const text = row.textContent || '';
                if (!text.includes('No properties')) {
                  const cellTexts = Array.from(cells).map(c => c.textContent?.trim() || '');
                  let value = 0;
                  cellTexts.forEach(t => {
                    if (t.match(/^\\\\$?[\\\\d,]+\\\\.?\\\\d*$/) || t.includes('$')) {
                      const num = parseFloat(t.replace(/[\\\\$,]/g, ''));
                      if (!isNaN(num) && num > value) value = num;
                    }
                  });
                  if (value >= 500) {
                    results.push({
                      name: cellTexts[0] || '',
                      type: cellTexts[1] || '',
                      holder: cellTexts[2] || '',
                      value: value
                    });
                  }
                }
              }
            });
            return JSON.stringify(results);
          })()
        "
      end tell
    end tell
  `;

  const resultJson = runAppleScript(extractScript).trim();

  if (resultJson && resultJson !== '[]') {
    try {
      const results = JSON.parse(resultJson);
      console.log(`  Found ${results.length} high-value results ($500+)`);

      // Append to results file
      const resultsFile = path.join(process.cwd(), 'data', 'scraped', 'wealthy-safari-results.json');
      let allResults: any[] = [];
      if (fs.existsSync(resultsFile)) {
        allResults = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
      }
      allResults.push(...results.map((r: any) => ({ ...r, searchTerm: surname, scrapedAt: new Date().toISOString() })));
      fs.writeFileSync(resultsFile, JSON.stringify(allResults, null, 2));

    } catch (e) {
      console.log('  Could not parse results');
    }
  } else {
    console.log('  No high-value results found');
  }
}

async function main() {
  console.log('========================================');
  console.log('Safari NC Cash Search - Wealthy Families');
  console.log('========================================');
  console.log(`Searching ${WEALTHY_NAMES.length} surnames\n`);
  console.log('Make sure Safari is open with NC Cash already loaded and CAPTCHA solved!');
  console.log('');

  // Ensure data directory exists
  const dataDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  for (let i = 0; i < WEALTHY_NAMES.length; i++) {
    const name = WEALTHY_NAMES[i];
    console.log(`[${i + 1}/${WEALTHY_NAMES.length}]`);

    await searchInSafari(name);

    // Wait between searches
    if (i < WEALTHY_NAMES.length - 1) {
      console.log('  Waiting 4 seconds...');
      await delay(4000);
    }
  }

  console.log('\n========================================');
  console.log('Search Complete!');
  console.log('========================================');
  console.log('Results saved to: data/scraped/wealthy-safari-results.json');
}

main().catch(console.error);
