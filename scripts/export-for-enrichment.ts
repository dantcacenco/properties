/**
 * Export contacts for data enrichment services (phone/email only)
 * Output: CSV file ready for Melissa, Accurate Append, etc.
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts, leads } from '../src/lib/db/schema';
import fs from 'fs';
import path from 'path';

async function exportForEnrichment() {
  initializeDatabase();

  console.log('Exporting contacts for enrichment (phone/email only)...\n');

  // Get all contacts
  const allContacts = db
    .select({
      contactId: contacts.id,
      leadId: contacts.leadId,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      address: contacts.address,
      city: contacts.city,
      state: contacts.state,
      zip: contacts.zip,
    })
    .from(contacts)
    .all();

  console.log(`Found ${allContacts.length} contacts to export\n`);

  // Create CSV header - format for data append services
  const header = [
    'contact_id',
    'lead_id',
    'first_name',
    'last_name',
    'address',
    'city',
    'state',
    'zip',
  ].join(',');

  // Create CSV rows
  const rows = allContacts.map(c => {
    return [
      c.contactId,
      c.leadId,
      `"${(c.firstName || '').replace(/"/g, '""')}"`,
      `"${(c.lastName || '').replace(/"/g, '""')}"`,
      `"${(c.address || '').replace(/"/g, '""')}"`,
      `"${(c.city || '').replace(/"/g, '""')}"`,
      c.state || '',
      c.zip || '',
    ].join(',');
  });

  const csv = [header, ...rows].join('\n');

  // Save to file
  const outputDir = path.join(process.cwd(), 'data', 'exports');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().split('T')[0];
  const filepath = path.join(outputDir, `contacts-for-enrichment-${timestamp}.csv`);
  fs.writeFileSync(filepath, csv);

  console.log(`Exported to: ${filepath}`);
  console.log(`Total contacts: ${allContacts.length}`);
  console.log('\nNext steps:');
  console.log('1. Upload this CSV to a data append service (Melissa, Accurate Append, etc.)');
  console.log('2. Download the enriched results with phone and email');
  console.log('3. Run: npx tsx scripts/import-enriched-data.ts <enriched-file.csv>');
}

exportForEnrichment().catch(console.error);
