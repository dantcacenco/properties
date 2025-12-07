import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

const dbPath = path.join(process.cwd(), 'data', 'unclaimed-property.db');

// Ensure the data directory exists
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');

// Initialize tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    owner_address TEXT,
    owner_city TEXT,
    owner_state TEXT,
    owner_zip TEXT,
    property_type TEXT,
    reported_value REAL,
    holder_name TEXT,
    date_reported TEXT,
    property_id TEXT,
    source_url TEXT,
    scraped_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id INTEGER REFERENCES properties(id),
    status TEXT NOT NULL DEFAULT 'new',
    priority INTEGER NOT NULL DEFAULT 3,
    estimated_value REAL,
    potential_fee REAL,
    notes TEXT,
    assigned_to TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER REFERENCES leads(id),
    contact_type TEXT NOT NULL DEFAULT 'owner',
    first_name TEXT,
    last_name TEXT,
    email TEXT,
    phone TEXT,
    address TEXT,
    city TEXT,
    state TEXT,
    zip TEXT,
    relationship_to_owner TEXT,
    is_primary INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS interactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER REFERENCES leads(id),
    contact_id INTEGER REFERENCES contacts(id),
    interaction_type TEXT NOT NULL,
    direction TEXT NOT NULL,
    subject TEXT,
    notes TEXT,
    outcome TEXT,
    scheduled_followup TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER REFERENCES leads(id),
    contact_id INTEGER REFERENCES contacts(id),
    contract_date TEXT,
    fee_percentage REAL,
    fee_cap REAL,
    contract_status TEXT NOT NULL DEFAULT 'draft',
    expiration_date TEXT,
    document_path TEXT,
    signed_document_path TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER REFERENCES leads(id),
    contract_id INTEGER REFERENCES contracts(id),
    state TEXT NOT NULL,
    claim_number TEXT,
    filed_date TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    approved_amount REAL,
    our_fee_amount REAL,
    payment_received_date TEXT,
    denial_reason TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER REFERENCES leads(id),
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT,
    priority INTEGER NOT NULL DEFAULT 3,
    status TEXT NOT NULL DEFAULT 'pending',
    assigned_to TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS state_scrape_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state TEXT NOT NULL,
    started_at TEXT NOT NULL,
    completed_at TEXT,
    records_found INTEGER DEFAULT 0,
    new_records INTEGER DEFAULT 0,
    updated_records INTEGER DEFAULT 0,
    errors TEXT,
    status TEXT NOT NULL DEFAULT 'running'
  );

  CREATE INDEX IF NOT EXISTS idx_properties_state ON properties(state);
  CREATE INDEX IF NOT EXISTS idx_properties_owner_name ON properties(owner_name);
  CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
  CREATE INDEX IF NOT EXISTS idx_leads_property_id ON leads(property_id);
  CREATE INDEX IF NOT EXISTS idx_contacts_lead_id ON contacts(lead_id);
  CREATE INDEX IF NOT EXISTS idx_interactions_lead_id ON interactions(lead_id);
  CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
  CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
`);

const db = drizzle(sqlite, { schema });

// Seed data
async function seed() {
  console.log('Initializing database and seeding...');

  // Sample properties for each state
  const propertiesData = [
    // NC Properties
    { state: 'NC' as const, ownerName: 'JOHNSON, MICHAEL', ownerCity: 'Charlotte', ownerState: 'NC', ownerZip: '28202', propertyType: 'cash' as const, reportedValue: 5234.50, holderName: 'Bank of America', dateReported: '2022-06-15' },
    { state: 'NC' as const, ownerName: 'SMITH, SARAH', ownerCity: 'Raleigh', ownerState: 'NC', ownerZip: '27601', propertyType: 'stock' as const, reportedValue: 12500.00, holderName: 'Fidelity Investments', dateReported: '2021-03-20' },
    { state: 'NC' as const, ownerName: 'WILLIAMS, JAMES', ownerCity: 'Durham', ownerState: 'NC', ownerZip: '27701', propertyType: 'insurance' as const, reportedValue: 8750.00, holderName: 'State Farm Insurance', dateReported: '2020-11-10' },
    { state: 'NC' as const, ownerName: 'BROWN, EMILY', ownerCity: 'Greensboro', ownerState: 'NC', ownerZip: '27401', propertyType: 'dividends' as const, reportedValue: 3200.00, holderName: 'Duke Energy', dateReported: '2023-01-05' },
    { state: 'NC' as const, ownerName: 'DAVIS, ROBERT', ownerCity: 'Winston-Salem', ownerState: 'NC', ownerZip: '27101', propertyType: 'wages' as const, reportedValue: 1850.75, holderName: 'Hanesbrands Inc', dateReported: '2022-09-22' },

    // SC Properties
    { state: 'SC' as const, ownerName: 'JONES, PATRICIA', ownerCity: 'Charleston', ownerState: 'SC', ownerZip: '29401', propertyType: 'cash' as const, reportedValue: 7500.00, holderName: 'Wells Fargo', dateReported: '2021-05-12' },
    { state: 'SC' as const, ownerName: 'MILLER, DAVID', ownerCity: 'Columbia', ownerState: 'SC', ownerZip: '29201', propertyType: 'insurance' as const, reportedValue: 15000.00, holderName: 'BlueCross BlueShield', dateReported: '2020-08-30' },
    { state: 'SC' as const, ownerName: 'WILSON, JENNIFER', ownerCity: 'Greenville', ownerState: 'SC', ownerZip: '29601', propertyType: 'stock' as const, reportedValue: 9800.00, holderName: 'Charles Schwab', dateReported: '2022-02-14' },
    { state: 'SC' as const, ownerName: 'MOORE, WILLIAM', ownerCity: 'Myrtle Beach', ownerState: 'SC', ownerZip: '29577', propertyType: 'safe_deposit' as const, reportedValue: 4200.00, holderName: 'First Citizens Bank', dateReported: '2021-11-28' },

    // WV Properties
    { state: 'WV' as const, ownerName: 'TAYLOR, ELIZABETH', ownerCity: 'Charleston', ownerState: 'WV', ownerZip: '25301', propertyType: 'cash' as const, reportedValue: 18500.00, holderName: 'WesBanco', dateReported: '2023-04-10' },
    { state: 'WV' as const, ownerName: 'ANDERSON, THOMAS', ownerCity: 'Huntington', ownerState: 'WV', ownerZip: '25701', propertyType: 'stock' as const, reportedValue: 25000.00, holderName: 'Morgan Stanley', dateReported: '2022-07-18' },
    { state: 'WV' as const, ownerName: 'THOMAS, MARGARET', ownerCity: 'Morgantown', ownerState: 'WV', ownerZip: '26501', propertyType: 'insurance' as const, reportedValue: 12000.00, holderName: 'Nationwide Insurance', dateReported: '2021-12-05' },
    { state: 'WV' as const, ownerName: 'JACKSON, RICHARD', ownerCity: 'Parkersburg', ownerState: 'WV', ownerZip: '26101', propertyType: 'dividends' as const, reportedValue: 8500.00, holderName: 'Appalachian Power', dateReported: '2023-02-20' },
    { state: 'WV' as const, ownerName: 'WHITE, SUSAN', ownerCity: 'Wheeling', ownerState: 'WV', ownerZip: '26003', propertyType: 'wages' as const, reportedValue: 4500.00, holderName: 'Ohio Valley Medical', dateReported: '2022-10-15' },
  ];

  // Insert properties
  for (const prop of propertiesData) {
    await db.insert(schema.properties).values({
      ...prop,
      scrapedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  }
  console.log(`Inserted ${propertiesData.length} properties`);

  // Create some leads from properties
  const insertedProps = await db.select().from(schema.properties).limit(8);

  for (let i = 0; i < insertedProps.length; i++) {
    const prop = insertedProps[i];
    const statuses = ['new', 'researching', 'contacted', 'interested', 'contract_sent', 'contract_signed', 'claim_filed', 'paid'] as const;
    const status = statuses[i % statuses.length];

    // Calculate fee based on state
    let potentialFee = (prop.reportedValue || 0) * 0.2;
    if (prop.state === 'NC') {
      potentialFee = Math.min((prop.reportedValue || 0) * 0.2, 1000);
    } else if (prop.state === 'SC') {
      potentialFee = (prop.reportedValue || 0) * 0.15;
    } else if (prop.state === 'WV') {
      potentialFee = (prop.reportedValue || 0) * 0.25;
    }

    const lead = await db.insert(schema.leads).values({
      propertyId: prop.id,
      status,
      priority: Math.floor(Math.random() * 3) + 1,
      estimatedValue: prop.reportedValue,
      potentialFee,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).returning();

    // Create contact for lead
    const nameParts = prop.ownerName.split(', ');
    await db.insert(schema.contacts).values({
      leadId: lead[0].id,
      contactType: 'owner',
      firstName: nameParts[1] || '',
      lastName: nameParts[0] || '',
      address: '123 Main St',
      city: prop.ownerCity,
      state: prop.ownerState,
      zip: prop.ownerZip,
      phone: `555-${String(Math.floor(Math.random() * 900) + 100)}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      email: `${(nameParts[1] || 'contact').toLowerCase()}.${(nameParts[0] || 'user').toLowerCase()}@email.com`,
      isPrimary: true,
      createdAt: new Date().toISOString(),
    });

    // Add some interactions for leads that are past 'new'
    if (['contacted', 'interested', 'contract_sent', 'contract_signed', 'claim_filed', 'paid'].includes(status)) {
      await db.insert(schema.interactions).values({
        leadId: lead[0].id,
        interactionType: 'call',
        direction: 'outbound',
        subject: 'Initial contact call',
        notes: 'Left voicemail explaining unclaimed property services',
        outcome: 'left_message',
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
    }

    // Add contracts for signed leads
    if (['contract_signed', 'claim_filed', 'paid'].includes(status)) {
      await db.insert(schema.contracts).values({
        leadId: lead[0].id,
        contractDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        feePercentage: prop.state === 'NC' ? 20 : prop.state === 'SC' ? 15 : 25,
        feeCap: prop.state === 'NC' ? 1000 : null,
        contractStatus: 'signed',
        createdAt: new Date().toISOString(),
      });
    }

    // Add claims for filed/paid leads
    if (['claim_filed', 'paid'].includes(status)) {
      const claimStatus = status === 'paid' ? 'paid' : 'submitted';
      await db.insert(schema.claims).values({
        leadId: lead[0].id,
        state: prop.state,
        claimNumber: `${prop.state}-${Date.now()}-${i}`,
        filedDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        status: claimStatus as 'paid' | 'submitted',
        approvedAmount: status === 'paid' ? prop.reportedValue : null,
        ourFeeAmount: status === 'paid' ? potentialFee : null,
        paymentReceivedDate: status === 'paid' ? new Date().toISOString() : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }
  console.log(`Created ${insertedProps.length} leads with contacts, interactions, contracts, and claims`);

  // Create some tasks
  const leads = await db.select().from(schema.leads).limit(5);
  const taskTitles = [
    'Follow up on voicemail',
    'Send contract via DocuSign',
    'Gather required documents',
    'Submit claim to state',
    'Check claim status',
  ];

  for (let i = 0; i < leads.length; i++) {
    await db.insert(schema.tasks).values({
      leadId: leads[i].id,
      title: taskTitles[i],
      description: `Task for lead #${leads[i].id}`,
      dueDate: new Date(Date.now() + (i + 1) * 24 * 60 * 60 * 1000).toISOString(),
      priority: Math.floor(Math.random() * 3) + 1,
      status: i === 0 ? 'in_progress' : 'pending',
      createdAt: new Date().toISOString(),
    });
  }
  console.log(`Created ${leads.length} tasks`);

  // Add a general task (not linked to a lead)
  await db.insert(schema.tasks).values({
    title: 'Renew NC Private Investigator License',
    description: 'Annual renewal required to operate in North Carolina',
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 1,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  await db.insert(schema.tasks).values({
    title: 'Register with NC State Treasurer',
    description: 'Annual registration fee $100',
    dueDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 2,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });

  console.log('Seed completed successfully!');
  process.exit(0);
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
