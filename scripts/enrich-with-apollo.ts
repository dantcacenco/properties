/**
 * Enrich contacts using Apollo.io API
 *
 * Setup:
 * 1. Sign up at https://www.apollo.io/ (free tier: 100 credits/month)
 * 2. Get your API key from Settings > Integrations > API Keys
 * 3. Set APOLLO_API_KEY environment variable
 *
 * Usage:
 * APOLLO_API_KEY=your_key npx tsx scripts/enrich-with-apollo.ts [batch_size]
 */

import { db, initializeDatabase } from '../src/lib/db';
import { contacts } from '../src/lib/db/schema';
import { eq, isNull, and, sql } from 'drizzle-orm';

const APOLLO_API_KEY = process.env.APOLLO_API_KEY;
const APOLLO_API_URL = 'https://api.apollo.io/api/v1/people/match';

interface ApolloResponse {
  person?: {
    id: string;
    first_name: string;
    last_name: string;
    name: string;
    email?: string;
    phone_numbers?: Array<{ raw_number: string; sanitized_number: string }>;
    linkedin_url?: string;
    facebook_url?: string;
    twitter_url?: string;
    organization_name?: string;
    title?: string;
  };
  error?: string;
}

async function enrichWithApollo(
  firstName: string,
  lastName: string,
  city?: string,
  state?: string
): Promise<ApolloResponse> {
  const body: Record<string, any> = {
    api_key: APOLLO_API_KEY,
    first_name: firstName,
    last_name: lastName,
    reveal_personal_emails: true,
    reveal_phone_number: true,
  };

  if (city && state) {
    body.city = city;
    body.state = state;
  }

  const response = await fetch(APOLLO_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  return await response.json();
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  if (!APOLLO_API_KEY) {
    console.error('Error: APOLLO_API_KEY environment variable is required');
    console.log('\nSetup instructions:');
    console.log('1. Sign up at https://www.apollo.io/');
    console.log('2. Go to Settings > Integrations > API Keys');
    console.log('3. Create an API key');
    console.log('4. Run: APOLLO_API_KEY=your_key npx tsx scripts/enrich-with-apollo.ts');
    process.exit(1);
  }

  initializeDatabase();

  const batchSize = parseInt(process.argv[2]) || 10;

  console.log('Apollo.io Contact Enrichment');
  console.log('============================');
  console.log(`Batch size: ${batchSize}`);
  console.log('');

  // Get contacts that haven't been enriched yet (no email and no phone)
  const unenrichedContacts = db
    .select({
      id: contacts.id,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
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
      const result = await enrichWithApollo(
        firstName,
        lastName,
        contact.city || undefined,
        contact.state || undefined
      );

      if (result.person) {
        const person = result.person;
        const updateData: Record<string, any> = {
          lastResearchedAt: new Date().toISOString(),
        };

        // Extract email
        if (person.email) {
          updateData.email = person.email;
          console.log(`  ✓ Email: ${updateData.email}`);
        }

        // Extract phone
        if (person.phone_numbers && person.phone_numbers.length > 0) {
          updateData.phone = person.phone_numbers[0].sanitized_number;
          if (person.phone_numbers.length > 1) {
            updateData.phoneSecondary = person.phone_numbers[1].sanitized_number;
          }
          console.log(`  ✓ Phone: ${updateData.phone}`);
        }

        // Extract LinkedIn
        if (person.linkedin_url) {
          updateData.linkedinUrl = person.linkedin_url;
          console.log(`  ✓ LinkedIn: ${updateData.linkedinUrl}`);
        }

        // Extract Facebook
        if (person.facebook_url) {
          updateData.facebookUrl = person.facebook_url;
          console.log(`  ✓ Facebook: ${updateData.facebookUrl}`);
        }

        db.update(contacts)
          .set(updateData)
          .where(eq(contacts.id, contact.id))
          .run();

        enriched++;
      } else if (result.error) {
        console.log(`  ! Error: ${result.error}`);
        errors++;
      } else {
        console.log(`  - Not found in Apollo database`);
        db.update(contacts)
          .set({ lastResearchedAt: new Date().toISOString() })
          .where(eq(contacts.id, contact.id))
          .run();
        notFound++;
      }

      // Rate limiting - be conservative
      await delay(500);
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
    console.log(`Run again: APOLLO_API_KEY=$APOLLO_API_KEY npx tsx scripts/enrich-with-apollo.ts`);
  }
}

main().catch(console.error);
