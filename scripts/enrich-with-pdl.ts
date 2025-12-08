/**
 * Enrich contacts using People Data Labs API
 *
 * Setup:
 * 1. Sign up at https://www.peopledatalabs.com/ (free tier: 100 requests/month)
 * 2. Get your API key from the dashboard
 * 3. Set PDL_API_KEY environment variable
 *
 * Usage:
 * PDL_API_KEY=your_key npx tsx scripts/enrich-with-pdl.ts [batch_size]
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq, isNull, and, sql } from 'drizzle-orm';

const PDL_API_KEY = process.env.PDL_API_KEY;
const PDL_API_URL = 'https://api.peopledatalabs.com/v5/person/enrich';

interface PDLResponse {
  status: number;
  data?: {
    full_name?: string;
    emails?: Array<{ address: string; type?: string }>;
    phone_numbers?: string[];
    linkedin_url?: string;
    facebook_url?: string;
    profiles?: Array<{ network: string; url: string }>;
  };
  error?: {
    message: string;
  };
}

async function enrichWithPDL(
  firstName: string,
  lastName: string,
  address?: string,
  city?: string,
  state?: string
): Promise<PDLResponse> {
  const params = new URLSearchParams({
    first_name: firstName,
    last_name: lastName,
  });

  if (city && state) {
    params.append('location', `${city}, ${state}`);
  }

  const response = await fetch(`${PDL_API_URL}?${params.toString()}`, {
    method: 'GET',
    headers: {
      'X-Api-Key': PDL_API_KEY!,
      'Accept': 'application/json',
    },
  });

  return await response.json();
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  if (!PDL_API_KEY) {
    console.error('Error: PDL_API_KEY environment variable is required');
    console.log('\nSetup instructions:');
    console.log('1. Sign up at https://www.peopledatalabs.com/');
    console.log('2. Get your API key from the dashboard');
    console.log('3. Run: PDL_API_KEY=your_key npx tsx scripts/enrich-with-pdl.ts');
    process.exit(1);
  }

  initializeDatabase();

  const batchSize = parseInt(process.argv[2]) || 10;

  console.log('People Data Labs Contact Enrichment');
  console.log('====================================');
  console.log(`Batch size: ${batchSize}`);
  console.log('');

  // Get contacts that haven't been enriched yet (no email and no phone)
  const unenrichedContacts = db
    .select({
      id: contacts.id,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      address: contacts.address,
      city: contacts.city,
      state: contacts.state,
      lastResearchedAt: contacts.lastResearchedAt,
    })
    .from(contacts)
    .where(
      and(
        isNull(contacts.email),
        isNull(contacts.phone),
        isNull(contacts.lastResearchedAt)
      )
    )
    .limit(batchSize)
    .all();

  console.log(`Found ${unenrichedContacts.length} contacts to enrich\n`);

  let enriched = 0;
  let notFound = 0;
  let errors = 0;

  for (const contact of unenrichedContacts) {
    const firstName = contact.firstName || '';
    const lastName = contact.lastName || '';

    if (!firstName || !lastName) {
      console.log(`[${enriched + notFound + errors + 1}] Skipping (no name): ID ${contact.id}`);
      notFound++;
      continue;
    }

    console.log(`[${enriched + notFound + errors + 1}/${unenrichedContacts.length}] ${firstName} ${lastName} (${contact.city}, ${contact.state})`);

    try {
      const result = await enrichWithPDL(
        firstName,
        lastName,
        contact.address || undefined,
        contact.city || undefined,
        contact.state || undefined
      );

      if (result.status === 200 && result.data) {
        const updateData: Record<string, any> = {
          lastResearchedAt: new Date().toISOString(),
        };

        // Extract email
        if (result.data.emails && result.data.emails.length > 0) {
          updateData.email = result.data.emails[0].address;
          console.log(`  ✓ Email: ${updateData.email}`);
        }

        // Extract phone
        if (result.data.phone_numbers && result.data.phone_numbers.length > 0) {
          updateData.phone = result.data.phone_numbers[0];
          if (result.data.phone_numbers.length > 1) {
            updateData.phoneSecondary = result.data.phone_numbers[1];
          }
          console.log(`  ✓ Phone: ${updateData.phone}`);
        }

        // Extract LinkedIn
        if (result.data.linkedin_url) {
          updateData.linkedinUrl = result.data.linkedin_url;
          console.log(`  ✓ LinkedIn: ${updateData.linkedinUrl}`);
        }

        // Extract Facebook from profiles
        if (result.data.profiles) {
          const facebook = result.data.profiles.find(p => p.network === 'facebook');
          if (facebook) {
            updateData.facebookUrl = facebook.url;
            console.log(`  ✓ Facebook: ${updateData.facebookUrl}`);
          }
        }

        db.update(contacts)
          .set(updateData)
          .where(eq(contacts.id, contact.id))
          .run();

        enriched++;
      } else if (result.status === 404) {
        console.log(`  - Not found in PDL database`);
        db.update(contacts)
          .set({ lastResearchedAt: new Date().toISOString() })
          .where(eq(contacts.id, contact.id))
          .run();
        notFound++;
      } else {
        console.log(`  ! Error: ${result.error?.message || 'Unknown error'}`);
        errors++;
      }

      // Rate limiting - PDL allows 10 requests per second
      await delay(150);
    } catch (error: any) {
      console.log(`  ! Exception: ${error.message}`);
      errors++;
    }
  }

  console.log('\n========================================');
  console.log('Enrichment complete!');
  console.log(`  Enriched: ${enriched}`);
  console.log(`  Not found: ${notFound}`);
  console.log(`  Errors: ${errors}`);
  console.log('========================================\n');

  // Show remaining count
  const remaining = db
    .select({ count: sql<number>`count(*)` })
    .from(contacts)
    .where(
      and(
        isNull(contacts.email),
        isNull(contacts.phone),
        isNull(contacts.lastResearchedAt)
      )
    )
    .get();

  if (remaining && remaining.count > 0) {
    console.log(`Remaining unenriched: ${remaining.count}`);
    console.log(`Run again to continue: PDL_API_KEY=$PDL_API_KEY npx tsx scripts/enrich-with-pdl.ts`);
  }
}

main().catch(console.error);
