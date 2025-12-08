import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { relations } from 'drizzle-orm';

// Enums as string literals for SQLite
export const states = ['NC', 'SC', 'WV'] as const;
export type State = typeof states[number];

export const propertyTypes = ['cash', 'stock', 'insurance', 'safe_deposit', 'wages', 'dividends', 'refunds', 'other'] as const;
export type PropertyType = typeof propertyTypes[number];

export const leadStatuses = [
  'new',
  'researching',
  'contacted',
  'interested',
  'contract_sent',
  'contract_signed',
  'claim_filed',
  'claim_approved',
  'paid',
  'closed_lost'
] as const;
export type LeadStatus = typeof leadStatuses[number];

export const contactTypes = ['owner', 'heir', 'executor', 'attorney', 'other'] as const;
export type ContactType = typeof contactTypes[number];

export const interactionTypes = ['call', 'email', 'letter', 'in_person', 'voicemail', 'text'] as const;
export type InteractionType = typeof interactionTypes[number];

export const interactionDirections = ['inbound', 'outbound'] as const;
export type InteractionDirection = typeof interactionDirections[number];

export const interactionOutcomes = [
  'no_answer',
  'left_message',
  'spoke_with',
  'email_sent',
  'email_opened',
  'meeting_scheduled',
  'not_interested',
  'wrong_number',
  'callback_requested'
] as const;
export type InteractionOutcome = typeof interactionOutcomes[number];

export const contractStatuses = ['draft', 'sent', 'signed', 'expired', 'cancelled'] as const;
export type ContractStatus = typeof contractStatuses[number];

export const claimStatuses = [
  'draft',
  'submitted',
  'under_review',
  'additional_docs_needed',
  'approved',
  'denied',
  'paid'
] as const;
export type ClaimStatus = typeof claimStatuses[number];

export const taskStatuses = ['pending', 'in_progress', 'completed', 'cancelled'] as const;
export type TaskStatus = typeof taskStatuses[number];

export const scrapeStatuses = ['running', 'completed', 'failed'] as const;
export type ScrapeStatus = typeof scrapeStatuses[number];

// Properties table - Raw scraped property data
export const properties = sqliteTable('properties', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  state: text('state').notNull().$type<State>(),
  ownerName: text('owner_name').notNull(),
  ownerAddress: text('owner_address'),
  ownerCity: text('owner_city'),
  ownerState: text('owner_state'),
  ownerZip: text('owner_zip'),
  propertyType: text('property_type').$type<PropertyType>(),
  reportedValue: real('reported_value'),
  holderName: text('holder_name'),
  dateReported: text('date_reported'),
  propertyId: text('property_id'),
  sourceUrl: text('source_url'),
  scrapedAt: text('scraped_at').notNull(),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
});

// Leads table - Properties we're actively pursuing
export const leads = sqliteTable('leads', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  propertyId: integer('property_id').references(() => properties.id),
  status: text('status').notNull().$type<LeadStatus>().default('new'),
  priority: integer('priority').notNull().default(3),
  estimatedValue: real('estimated_value'),
  potentialFee: real('potential_fee'),
  notes: text('notes'),
  assignedTo: text('assigned_to'),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
  updatedAt: text('updated_at').notNull().default(new Date().toISOString()),
});

// Contacts table - People/entities associated with leads
export const contacts = sqliteTable('contacts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leadId: integer('lead_id').references(() => leads.id),
  contactType: text('contact_type').notNull().$type<ContactType>().default('owner'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  email: text('email'),
  phone: text('phone'),
  phoneSecondary: text('phone_secondary'),
  address: text('address'),
  city: text('city'),
  state: text('state'),
  zip: text('zip'),
  // Verified social profiles (confirmed by user)
  linkedinUrl: text('linkedin_url'),
  facebookUrl: text('facebook_url'),
  instagramUrl: text('instagram_url'),
  tiktokUrl: text('tiktok_url'),
  // Potential social profiles (auto-discovered, JSON arrays)
  potentialInstagramUrls: text('potential_instagram_urls'),
  potentialFacebookUrls: text('potential_facebook_urls'),
  socialProfilesCheckedAt: text('social_profiles_checked_at'),
  // Research metadata
  lastResearchedAt: text('last_researched_at'),
  researchNotes: text('research_notes'),
  relationshipToOwner: text('relationship_to_owner'),
  isPrimary: integer('is_primary', { mode: 'boolean' }).default(false),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
});

// Interactions table - All touchpoints with contacts
export const interactions = sqliteTable('interactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leadId: integer('lead_id').references(() => leads.id),
  contactId: integer('contact_id').references(() => contacts.id),
  interactionType: text('interaction_type').notNull().$type<InteractionType>(),
  direction: text('direction').notNull().$type<InteractionDirection>(),
  subject: text('subject'),
  notes: text('notes'),
  outcome: text('outcome').$type<InteractionOutcome>(),
  scheduledFollowup: text('scheduled_followup'),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
});

// Contracts table - Signed agreements
export const contracts = sqliteTable('contracts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leadId: integer('lead_id').references(() => leads.id),
  contactId: integer('contact_id').references(() => contacts.id),
  contractDate: text('contract_date'),
  feePercentage: real('fee_percentage'),
  feeCap: real('fee_cap'),
  contractStatus: text('contract_status').notNull().$type<ContractStatus>().default('draft'),
  expirationDate: text('expiration_date'),
  documentPath: text('document_path'),
  signedDocumentPath: text('signed_document_path'),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
});

// Claims table - Filed claims with states
export const claims = sqliteTable('claims', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leadId: integer('lead_id').references(() => leads.id),
  contractId: integer('contract_id').references(() => contracts.id),
  state: text('state').notNull().$type<State>(),
  claimNumber: text('claim_number'),
  filedDate: text('filed_date'),
  status: text('status').notNull().$type<ClaimStatus>().default('draft'),
  approvedAmount: real('approved_amount'),
  ourFeeAmount: real('our_fee_amount'),
  paymentReceivedDate: text('payment_received_date'),
  denialReason: text('denial_reason'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
  updatedAt: text('updated_at').notNull().default(new Date().toISOString()),
});

// Tasks table - To-do items and reminders
export const tasks = sqliteTable('tasks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  leadId: integer('lead_id').references(() => leads.id),
  title: text('title').notNull(),
  description: text('description'),
  dueDate: text('due_date'),
  priority: integer('priority').notNull().default(3),
  status: text('status').notNull().$type<TaskStatus>().default('pending'),
  assignedTo: text('assigned_to'),
  createdAt: text('created_at').notNull().default(new Date().toISOString()),
  completedAt: text('completed_at'),
});

// State scrape logs table
export const stateScrapeLog = sqliteTable('state_scrape_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  state: text('state').notNull().$type<State>(),
  startedAt: text('started_at').notNull(),
  completedAt: text('completed_at'),
  recordsFound: integer('records_found').default(0),
  newRecords: integer('new_records').default(0),
  updatedRecords: integer('updated_records').default(0),
  errors: text('errors'),
  status: text('status').notNull().$type<ScrapeStatus>().default('running'),
});

// Relations
export const propertiesRelations = relations(properties, ({ many }) => ({
  leads: many(leads),
}));

export const leadsRelations = relations(leads, ({ one, many }) => ({
  property: one(properties, {
    fields: [leads.propertyId],
    references: [properties.id],
  }),
  contacts: many(contacts),
  interactions: many(interactions),
  contracts: many(contracts),
  claims: many(claims),
  tasks: many(tasks),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  lead: one(leads, {
    fields: [contacts.leadId],
    references: [leads.id],
  }),
  interactions: many(interactions),
  contracts: many(contracts),
}));

export const interactionsRelations = relations(interactions, ({ one }) => ({
  lead: one(leads, {
    fields: [interactions.leadId],
    references: [leads.id],
  }),
  contact: one(contacts, {
    fields: [interactions.contactId],
    references: [contacts.id],
  }),
}));

export const contractsRelations = relations(contracts, ({ one, many }) => ({
  lead: one(leads, {
    fields: [contracts.leadId],
    references: [leads.id],
  }),
  contact: one(contacts, {
    fields: [contracts.contactId],
    references: [contacts.id],
  }),
  claims: many(claims),
}));

export const claimsRelations = relations(claims, ({ one }) => ({
  lead: one(leads, {
    fields: [claims.leadId],
    references: [leads.id],
  }),
  contract: one(contracts, {
    fields: [claims.contractId],
    references: [contracts.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  lead: one(leads, {
    fields: [tasks.leadId],
    references: [leads.id],
  }),
}));

// Type exports for use in components
export type Property = typeof properties.$inferSelect;
export type NewProperty = typeof properties.$inferInsert;
export type Lead = typeof leads.$inferSelect;
export type NewLead = typeof leads.$inferInsert;
export type Contact = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
export type Interaction = typeof interactions.$inferSelect;
export type NewInteraction = typeof interactions.$inferInsert;
export type Contract = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;
export type Claim = typeof claims.$inferSelect;
export type NewClaim = typeof claims.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
export type StateScrapeLog = typeof stateScrapeLog.$inferSelect;
export type NewStateScrapeLog = typeof stateScrapeLog.$inferInsert;
