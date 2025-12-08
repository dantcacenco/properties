/**
 * Import scraped NC Cash data into the CRM database
 */

import fs from 'fs';
import path from 'path';
import { db, initializeDatabase } from '../src/lib/db';
import { properties, leads, contacts } from '../src/lib/db/schema';
import { eq } from 'drizzle-orm';

// Parse address into components
function parseAddress(fullAddress: string): {
  address: string;
  city: string;
  state: string;
  zip: string;
} {
  // Pattern: "123 Main St City NC 12345" or "123 Main St City, NC 12345"
  const parts = fullAddress.trim();

  // Try to extract zip code (5 digits at end)
  const zipMatch = parts.match(/(\d{5})(-\d{4})?$/);
  const zip = zipMatch ? zipMatch[1] : '';

  // Try to extract state (2 letter code before zip)
  const stateMatch = parts.match(/\b([A-Z]{2})\s+\d{5}/);
  const state = stateMatch ? stateMatch[1] : '';

  // Remove zip and state to find city
  let remaining = parts.replace(/\s*\d{5}(-\d{4})?\s*$/, '').replace(/,?\s*[A-Z]{2}\s*$/, '').trim();

  // Last word(s) before state are usually the city
  // This is imperfect but works for most cases
  const words = remaining.split(/\s+/);

  // Try to find city - usually last 1-2 words that look like a city name
  let cityWords: string[] = [];
  let addressWords: string[] = [];

  // Common city indicators
  const cityStartWords = ['APT', 'UNIT', 'STE', 'SUITE', '#', 'BUILDING', 'BLDG'];

  for (let i = words.length - 1; i >= 0; i--) {
    const word = words[i].toUpperCase();
    // If we hit an apartment/unit indicator, everything before is address
    if (cityStartWords.some(c => word.startsWith(c)) || word.match(/^\d+$/)) {
      addressWords = words.slice(0, i + 1);
      break;
    }
    // Likely part of city name
    if (cityWords.length < 3 && !word.match(/^\d/) && word.length > 1) {
      cityWords.unshift(words[i]);
    } else {
      addressWords = words.slice(0, i + 1);
      break;
    }
  }

  if (addressWords.length === 0) {
    addressWords = words.slice(0, -cityWords.length);
  }

  return {
    address: addressWords.join(' '),
    city: cityWords.join(' '),
    state,
    zip,
  };
}

// Clean owner name - remove duplicates like "SMITH SMITH" -> "SMITH"
function cleanOwnerName(name: string): string {
  const parts = name.trim().split(/\s+/);
  // Check if it's a duplicate like "SMITH SMITH"
  if (parts.length === 2 && parts[0].toUpperCase() === parts[1].toUpperCase()) {
    return parts[0];
  }
  return name.trim();
}

// Map owner relation to property type
function mapPropertyType(relation: string): string {
  const r = relation.toUpperCase();
  if (r.includes('PAYEE') || r.includes('CHECK')) return 'cash';
  if (r.includes('STOCK') || r.includes('SHARE')) return 'stock';
  if (r.includes('INSURANCE') || r.includes('BENEFICIARY')) return 'insurance';
  if (r.includes('SAFE') || r.includes('DEPOSIT')) return 'safe_deposit';
  if (r.includes('WAGE') || r.includes('SALARY')) return 'wages';
  if (r.includes('DIVIDEND')) return 'dividends';
  if (r.includes('REFUND')) return 'refunds';
  return 'other';
}

async function importData() {
  // Find the most recent scraped file - check wealthy-families first, then nc-full
  const scrapedDir = path.join(process.cwd(), 'data', 'scraped');

  // Check command line arg for specific file
  const specificFile = process.argv[2];
  let latestFile: string;

  if (specificFile) {
    latestFile = path.join(scrapedDir, specificFile);
    if (!fs.existsSync(latestFile)) {
      console.log(`File not found: ${specificFile}`);
      return;
    }
  } else {
    // Auto-detect: prefer wealthy-families, then nc-full
    const wealthyFiles = fs.readdirSync(scrapedDir)
      .filter(f => f.endsWith('.json') && f.startsWith('wealthy-families'))
      .sort()
      .reverse();

    const ncFullFiles = fs.readdirSync(scrapedDir)
      .filter(f => f.endsWith('.json') && f.startsWith('nc-full'))
      .sort()
      .reverse();

    const files = [...wealthyFiles, ...ncFullFiles];

    if (files.length === 0) {
      console.log('No scraped data files found!');
      return;
    }

    latestFile = path.join(scrapedDir, files[0]);
  }

  console.log(`\nImporting from: ${path.basename(latestFile)}\n`);

  const rawData = JSON.parse(fs.readFileSync(latestFile, 'utf-8'));
  console.log(`Found ${rawData.length} records to import\n`);

  initializeDatabase();

  let imported = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (const item of rawData) {
    try {
      // Check if property already exists by propertyId
      const existing = db.select()
        .from(properties)
        .where(eq(properties.propertyId, item.propertyId))
        .get();

      if (existing) {
        skipped++;
        continue;
      }

      // Parse address
      const parsedAddress = parseAddress(item.address || '');
      const cleanedName = cleanOwnerName(item.ownerName);

      // Insert property
      const propertyResult = db.insert(properties).values({
        state: 'NC',
        ownerName: cleanedName,
        ownerAddress: parsedAddress.address || item.address,
        ownerCity: parsedAddress.city,
        ownerState: parsedAddress.state || 'NC',
        ownerZip: parsedAddress.zip,
        propertyType: mapPropertyType(item.ownerRelation || ''),
        reportedValue: item.amount || 0,
        holderName: item.reportedBy || null,
        propertyId: item.propertyId,
        sourceUrl: item.sourceUrl,
        scrapedAt: item.scrapedAt || now,
        createdAt: now,
      }).returning().get();

      // Create lead
      const leadResult = db.insert(leads).values({
        propertyId: propertyResult.id,
        status: 'new',
        priority: item.isOverHundred ? 1 : (item.amount > 50 ? 2 : 3),
        estimatedValue: item.isOverHundred ? 150 : item.amount,
        potentialFee: (item.isOverHundred ? 150 : item.amount) * 0.15,
        notes: `${item.ownerRelation || ''} - ${item.amountDisplay || ''}`.trim(),
        createdAt: now,
        updatedAt: now,
      }).returning().get();

      // Create contact from owner info
      const nameParts = cleanedName.split(/\s+/);
      const firstName = nameParts.length > 1 ? nameParts[0] : '';
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0];

      db.insert(contacts).values({
        leadId: leadResult.id,
        contactType: 'owner',
        firstName: firstName,
        lastName: lastName,
        address: parsedAddress.address || item.address,
        city: parsedAddress.city,
        state: parsedAddress.state || 'NC',
        zip: parsedAddress.zip,
        isPrimary: true,
        createdAt: now,
      }).run();

      imported++;

      if (imported % 100 === 0) {
        console.log(`  Imported ${imported} records...`);
      }
    } catch (error: any) {
      console.error(`Error importing ${item.propertyId}: ${error.message}`);
    }
  }

  console.log(`\n========================================`);
  console.log(`Import complete!`);
  console.log(`  Imported: ${imported}`);
  console.log(`  Skipped (duplicates): ${skipped}`);
  console.log(`========================================\n`);
}

importData().catch(console.error);
