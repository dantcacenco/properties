/**
 * NC Cash Manual Search Assistant
 *
 * This script helps you search for wealthy family names manually.
 * It will:
 * 1. Open NC Cash in your default browser
 * 2. Show you the names to search
 * 3. You search manually and solve any CAPTCHAs
 * 4. Copy the results page HTML and paste when prompted
 *
 * Usage: npx tsx scripts/nc-manual-assist.ts
 */

import { execSync } from 'child_process';
import * as readline from 'readline';
import fs from 'fs';
import path from 'path';

const WEALTHY_NAMES = [
  'CECIL', 'VANDERBILT', 'GROVE', 'SEELY',
  'REED', 'BAIRD', 'PATTON', 'MCDOWELL', 'PACK', 'WESTALL', 'VANCE',
  'THORNTON', 'MORRISON', 'BLACKWELL', 'RUTHERFORD', 'BRADFORD',
  'WELLINGTON', 'WORTHINGTON', 'PEMBERTON', 'KINGSTON', 'WINDSOR',
  'REYNOLDS', 'DAVIDSON', 'MONTGOMERY', 'FITZGERALD', 'HAMILTON',
  'MERRIMON', 'RANKIN', 'WEAVER', 'JUSTICE',
  'ASHWORTH', 'PRESCOTT', 'HARTWELL', 'STERLING'
];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log('========================================');
  console.log('NC Cash Manual Search Assistant');
  console.log('========================================\n');

  console.log('This will help you search for wealthy Asheville families.\n');
  console.log('Steps:');
  console.log('1. Open NC Cash search page');
  console.log('2. Search each name I show you');
  console.log('3. Copy results (Cmd+A, Cmd+C on results table)');
  console.log('4. Press Enter when done with each name\n');

  // Open NC Cash
  console.log('Opening NC Cash search page...');
  execSync('open "https://unclaimed.nccash.gov/app/claim-search"');

  await question('\nPress Enter when the page is loaded and you\'ve solved any CAPTCHA...');

  const resultsDir = path.join(process.cwd(), 'data', 'scraped');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir, { recursive: true });
  }

  const allResults: any[] = [];

  console.log('\n========================================');
  console.log('Ready to search! Here are the names:\n');

  for (let i = 0; i < WEALTHY_NAMES.length; i++) {
    const name = WEALTHY_NAMES[i];
    console.log(`\n[${i + 1}/${WEALTHY_NAMES.length}] Search for: ${name}`);
    console.log(`   Enter "${name}" in the Last Name field and click Search`);

    const response = await question('   Press Enter when done (or type "skip" to skip, "quit" to stop): ');

    if (response.toLowerCase() === 'quit') {
      console.log('\nStopping early...');
      break;
    }

    if (response.toLowerCase() === 'skip') {
      console.log('   Skipped');
      continue;
    }

    // Record that we searched this name
    allResults.push({
      searchTerm: name,
      searchedAt: new Date().toISOString(),
      note: 'Manual search completed'
    });
  }

  console.log('\n========================================');
  console.log('Search Complete!');
  console.log('========================================\n');

  console.log(`Searched ${allResults.length} names.`);
  console.log('\nNow, to extract the data from NC Cash:');
  console.log('1. Go to your browser');
  console.log('2. Open Developer Tools (Cmd+Option+I)');
  console.log('3. Go to Console tab');
  console.log('4. Paste this code and press Enter:\n');

  console.log(`
// Copy this entire block:
(function() {
  const data = [];
  document.querySelectorAll('table tbody tr').forEach(row => {
    const cells = row.querySelectorAll('td');
    if (cells.length >= 4 && !row.textContent.includes('No properties')) {
      const texts = Array.from(cells).map(c => c.textContent?.trim() || '');
      let value = 0;
      texts.forEach(t => {
        if (t.includes('$')) {
          const num = parseFloat(t.replace(/[$,]/g, ''));
          if (!isNaN(num)) value = num;
        }
      });
      if (value >= 100) { // Properties worth $100+
        data.push({ name: texts[0], type: texts[1], holder: texts[2], value: value });
      }
    }
  });
  console.log('Found', data.length, 'properties worth $100+');
  copy(JSON.stringify(data, null, 2));
  console.log('Data copied to clipboard!');
})();
`);

  console.log('\n5. The data will be copied to your clipboard');
  console.log('6. Create a file and paste the data to save it\n');

  rl.close();
}

main().catch(console.error);
