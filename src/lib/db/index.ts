import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'unclaimed-property.db');

// Ensure the data directory exists
import fs from 'fs';
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');

export const db = drizzle(sqlite, { schema });

// Initialize tables
export function initializeDatabase() {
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
}

// Initialize on import
initializeDatabase();

export default db;
