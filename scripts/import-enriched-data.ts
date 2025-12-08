/**
 * Import enriched contact data back into the database
 * Expects CSV with contact_id and enriched fields
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';

// Parse CSV line handling quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

async function importEnrichedData() {
  const inputFile = process.argv[2];

  if (!inputFile) {
    console.log('Usage: npx tsx scripts/import-enriched-data.ts <enriched-file.csv>');
    console.log('\nExpected CSV columns (at minimum):');
    console.log('  - contact_id (required)');
    console.log('  - email (optional)');
    console.log('  - phone (optional)');
    console.log('  - phone_secondary (optional)');
    console.log('  - linkedin_url (optional)');
    console.log('  - facebook_url (optional)');
    console.log('  - instagram_url (optional)');
    console.log('  - tiktok_url (optional)');
    process.exit(1);
  }

  if (!fs.existsSync(inputFile)) {
    console.error(`File not found: ${inputFile}`);
    process.exit(1);
  }

  initializeDatabase();

  const content = fs.readFileSync(inputFile, 'utf-8');
  const lines = content.split('\n').filter(l => l.trim());

  if (lines.length < 2) {
    console.error('CSV file must have header and at least one data row');
    process.exit(1);
  }

  // Parse header
  const header = parseCSVLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9_]/g, '_'));
  console.log('Found columns:', header.join(', '));

  // Find column indices
  const contactIdIdx = header.indexOf('contact_id');
  if (contactIdIdx === -1) {
    console.error('contact_id column is required');
    process.exit(1);
  }

  const emailIdx = header.indexOf('email');
  const phoneIdx = header.indexOf('phone');
  const phoneSecondaryIdx = header.indexOf('phone_secondary');
  const linkedinIdx = header.indexOf('linkedin_url');
  const facebookIdx = header.indexOf('facebook_url');
  const instagramIdx = header.indexOf('instagram_url');
  const tiktokIdx = header.indexOf('tiktok_url');

  console.log(`\nProcessing ${lines.length - 1} records...\n`);

  let updated = 0;
  let skipped = 0;
  let errors = 0;
  const now = new Date().toISOString();

  for (let i = 1; i < lines.length; i++) {
    try {
      const values = parseCSVLine(lines[i]);
      const contactId = parseInt(values[contactIdIdx]);

      if (isNaN(contactId)) {
        skipped++;
        continue;
      }

      // Build update object with only non-empty values
      const updateData: Record<string, any> = {
        lastResearchedAt: now,
      };

      if (emailIdx !== -1 && values[emailIdx]) {
        updateData.email = values[emailIdx];
      }
      if (phoneIdx !== -1 && values[phoneIdx]) {
        updateData.phone = values[phoneIdx];
      }
      if (phoneSecondaryIdx !== -1 && values[phoneSecondaryIdx]) {
        updateData.phoneSecondary = values[phoneSecondaryIdx];
      }
      if (linkedinIdx !== -1 && values[linkedinIdx]) {
        updateData.linkedinUrl = values[linkedinIdx];
      }
      if (facebookIdx !== -1 && values[facebookIdx]) {
        updateData.facebookUrl = values[facebookIdx];
      }
      if (instagramIdx !== -1 && values[instagramIdx]) {
        updateData.instagramUrl = values[instagramIdx];
      }
      if (tiktokIdx !== -1 && values[tiktokIdx]) {
        updateData.tiktokUrl = values[tiktokIdx];
      }

      // Only update if we have something to update
      if (Object.keys(updateData).length > 1) {
        db.update(contacts)
          .set(updateData)
          .where(eq(contacts.id, contactId))
          .run();
        updated++;
      } else {
        skipped++;
      }

      if (updated % 1000 === 0 && updated > 0) {
        console.log(`  Updated ${updated} contacts...`);
      }
    } catch (error: any) {
      errors++;
      if (errors < 10) {
        console.error(`Error on line ${i + 1}: ${error.message}`);
      }
    }
  }

  console.log(`\n========================================`);
  console.log(`Import complete!`);
  console.log(`  Updated: ${updated}`);
  console.log(`  Skipped: ${skipped}`);
  console.log(`  Errors: ${errors}`);
  console.log(`========================================\n`);
}

importEnrichedData().catch(console.error);
