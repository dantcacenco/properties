'use server';

import { db } from '@/lib/db';
import { properties, leads, contacts, interactions, contracts, claims, tasks, stateScrapeLog } from '@/lib/db/schema';
import { eq, desc, sql, and, gte, lte, count, sum, like, or, isNull, not } from 'drizzle-orm';
import type { NewProperty, NewLead, NewContact, NewInteraction, NewContract, NewClaim, NewTask, LeadStatus, ClaimStatus, TaskStatus, State, PropertyType } from '@/lib/db/schema';
import { revalidatePath } from 'next/cache';

// Dashboard Stats
export async function getDashboardStats() {
  const totalLeads = await db.select({ count: count() }).from(leads);
  const activeClaims = await db.select({ count: count() }).from(claims).where(
    and(
      not(eq(claims.status, 'paid')),
      not(eq(claims.status, 'denied'))
    )
  );
  const pendingContracts = await db.select({ count: count() }).from(contracts).where(
    or(eq(contracts.contractStatus, 'sent'), eq(contracts.contractStatus, 'draft'))
  );

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString();

  const revenueThisMonth = await db.select({ total: sum(claims.ourFeeAmount) })
    .from(claims)
    .where(
      and(
        eq(claims.status, 'paid'),
        gte(claims.paymentReceivedDate, startOfMonth)
      )
    );

  const revenueThisYear = await db.select({ total: sum(claims.ourFeeAmount) })
    .from(claims)
    .where(
      and(
        eq(claims.status, 'paid'),
        gte(claims.paymentReceivedDate, startOfYear)
      )
    );

  return {
    totalLeads: totalLeads[0].count,
    activeClaims: activeClaims[0].count,
    pendingContracts: pendingContracts[0].count,
    revenueThisMonth: revenueThisMonth[0].total || 0,
    revenueThisYear: revenueThisYear[0].total || 0,
  };
}

// Get leads by status for pipeline
export async function getLeadsByStatus() {
  const result = await db.select({
    status: leads.status,
    count: count(),
  })
    .from(leads)
    .groupBy(leads.status);

  return result;
}

// Get leads by state
export async function getLeadsByState() {
  const result = await db.select({
    state: properties.state,
    count: count(),
  })
    .from(leads)
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .groupBy(properties.state);

  return result;
}

// Get recent activity
export async function getRecentActivity(limit = 10) {
  const recentInteractions = await db.select({
    id: interactions.id,
    type: sql<string>`'interaction'`,
    title: interactions.subject,
    description: interactions.notes,
    createdAt: interactions.createdAt,
    leadId: interactions.leadId,
  })
    .from(interactions)
    .orderBy(desc(interactions.createdAt))
    .limit(limit);

  return recentInteractions;
}

// Get tasks due today/this week
export async function getUpcomingTasks(days = 7) {
  const now = new Date();
  const endDate = new Date();
  endDate.setDate(now.getDate() + days);

  const result = await db.select()
    .from(tasks)
    .where(
      and(
        eq(tasks.status, 'pending'),
        lte(tasks.dueDate, endDate.toISOString())
      )
    )
    .orderBy(tasks.dueDate)
    .limit(10);

  return result;
}

// Get monthly revenue for chart
export async function getMonthlyRevenue(year = new Date().getFullYear()) {
  const monthlyData = [];

  for (let month = 0; month < 12; month++) {
    const startOfMonth = new Date(year, month, 1).toISOString();
    const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59).toISOString();

    const result = await db.select({ total: sum(claims.ourFeeAmount) })
      .from(claims)
      .where(
        and(
          eq(claims.status, 'paid'),
          gte(claims.paymentReceivedDate, startOfMonth),
          lte(claims.paymentReceivedDate, endOfMonth)
        )
      );

    monthlyData.push({
      month: new Date(year, month).toLocaleString('default', { month: 'short' }),
      revenue: Number(result[0].total) || 0,
    });
  }

  return monthlyData;
}

// Properties
export async function getProperties(options: {
  page?: number;
  limit?: number;
  state?: string;
  propertyType?: string;
  search?: string;
  minValue?: number;
  maxValue?: number;
} = {}) {
  const { page = 1, limit = 20, state, propertyType, search, minValue, maxValue } = options;
  const offset = (page - 1) * limit;

  const conditions = [];

  if (state) conditions.push(eq(properties.state, state as State));
  if (propertyType) conditions.push(eq(properties.propertyType, propertyType as PropertyType));
  if (minValue) conditions.push(gte(properties.reportedValue, minValue));
  if (maxValue) conditions.push(lte(properties.reportedValue, maxValue));
  if (search) conditions.push(like(properties.ownerName, `%${search}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [result, countResult] = await Promise.all([
    db.select()
      .from(properties)
      .where(whereClause)
      .orderBy(desc(properties.reportedValue))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() })
      .from(properties)
      .where(whereClause),
  ]);

  return {
    properties: result,
    total: countResult[0].count,
    page,
    totalPages: Math.ceil(countResult[0].count / limit),
  };
}

export async function createProperty(data: NewProperty) {
  const result = await db.insert(properties).values({
    ...data,
    scrapedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/properties');
  return result[0];
}

// Leads
export async function getLeads(options: {
  page?: number;
  limit?: number;
  status?: LeadStatus;
  state?: string;
  search?: string;
} = {}) {
  const { page = 1, limit = 20, status, state, search } = options;
  const offset = (page - 1) * limit;

  const conditions = [];

  if (status) conditions.push(eq(leads.status, status));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const result = await db.select({
    lead: leads,
    property: properties,
  })
    .from(leads)
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .where(whereClause)
    .orderBy(desc(leads.createdAt))
    .limit(limit)
    .offset(offset);

  const countResult = await db.select({ count: count() })
    .from(leads)
    .where(whereClause);

  return {
    leads: result.map(r => ({ ...r.lead, property: r.property })),
    total: countResult[0].count,
    page,
    totalPages: Math.ceil(countResult[0].count / limit),
  };
}

export async function getLeadById(id: number) {
  const result = await db.select({
    lead: leads,
    property: properties,
  })
    .from(leads)
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .where(eq(leads.id, id))
    .limit(1);

  if (result.length === 0) return null;

  const leadContacts = await db.select().from(contacts).where(eq(contacts.leadId, id));
  const leadInteractions = await db.select().from(interactions).where(eq(interactions.leadId, id)).orderBy(desc(interactions.createdAt));
  const leadContracts = await db.select().from(contracts).where(eq(contracts.leadId, id));
  const leadClaims = await db.select().from(claims).where(eq(claims.leadId, id));
  const leadTasks = await db.select().from(tasks).where(eq(tasks.leadId, id));

  return {
    ...result[0].lead,
    property: result[0].property,
    contacts: leadContacts,
    interactions: leadInteractions,
    contracts: leadContracts,
    claims: leadClaims,
    tasks: leadTasks,
  };
}

export async function createLead(data: NewLead) {
  const result = await db.insert(leads).values({
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/leads');
  revalidatePath('/');
  return result[0];
}

export async function updateLeadStatus(id: number, status: LeadStatus) {
  const result = await db.update(leads)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(leads.id, id))
    .returning();
  revalidatePath('/leads');
  revalidatePath('/');
  return result[0];
}

export async function updateLead(id: number, data: Partial<NewLead>) {
  const result = await db.update(leads)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(leads.id, id))
    .returning();
  revalidatePath('/leads');
  revalidatePath('/');
  return result[0];
}

export async function createLeadFromProperty(propertyId: number) {
  const property = await db.select().from(properties).where(eq(properties.id, propertyId)).limit(1);

  if (property.length === 0) throw new Error('Property not found');

  const existingLead = await db.select().from(leads).where(eq(leads.propertyId, propertyId)).limit(1);
  if (existingLead.length > 0) throw new Error('Lead already exists for this property');

  const prop = property[0];
  const estimatedValue = prop.reportedValue || 0;

  // Calculate potential fee based on state rules
  let potentialFee = estimatedValue * 0.2;
  if (prop.state === 'NC') {
    potentialFee = Math.min(estimatedValue * 0.2, 1000);
  } else if (prop.state === 'SC') {
    potentialFee = estimatedValue * 0.15;
  } else if (prop.state === 'WV') {
    potentialFee = estimatedValue * 0.25;
  }

  const result = await db.insert(leads).values({
    propertyId,
    status: 'new',
    priority: 3,
    estimatedValue,
    potentialFee,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }).returning();

  // Create initial contact from property owner info
  if (prop.ownerName) {
    const nameParts = prop.ownerName.split(' ');
    await db.insert(contacts).values({
      leadId: result[0].id,
      contactType: 'owner',
      firstName: nameParts[0] || '',
      lastName: nameParts.slice(1).join(' ') || '',
      address: prop.ownerAddress,
      city: prop.ownerCity,
      state: prop.ownerState,
      zip: prop.ownerZip,
      isPrimary: true,
      createdAt: new Date().toISOString(),
    });
  }

  revalidatePath('/leads');
  revalidatePath('/properties');
  revalidatePath('/');
  return result[0];
}

// Contacts
export async function getContacts(options: {
  page?: number;
  limit?: number;
  search?: string;
} = {}) {
  const { page = 1, limit = 20, search } = options;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        like(contacts.firstName, `%${search}%`),
        like(contacts.lastName, `%${search}%`),
        like(contacts.email, `%${search}%`),
        like(contacts.phone, `%${search}%`)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const result = await db.select({
    contact: contacts,
    lead: leads,
    property: properties,
  })
    .from(contacts)
    .leftJoin(leads, eq(contacts.leadId, leads.id))
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .where(whereClause)
    .orderBy(desc(contacts.createdAt))
    .limit(limit)
    .offset(offset);

  const countResult = await db.select({ count: count() })
    .from(contacts)
    .where(whereClause);

  return {
    contacts: result.map(r => ({ ...r.contact, lead: r.lead, property: r.property })),
    total: countResult[0].count,
    page,
    totalPages: Math.ceil(countResult[0].count / limit),
  };
}

export async function createContact(data: NewContact) {
  const result = await db.insert(contacts).values({
    ...data,
    createdAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/contacts');
  revalidatePath('/leads');
  return result[0];
}

export async function updateContact(id: number, data: Partial<NewContact>) {
  const result = await db.update(contacts)
    .set(data)
    .where(eq(contacts.id, id))
    .returning();
  revalidatePath('/contacts');
  revalidatePath('/leads');
  return result[0];
}

// Interactions
export async function createInteraction(data: NewInteraction) {
  const result = await db.insert(interactions).values({
    ...data,
    createdAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/leads');
  return result[0];
}

// Contracts
export async function createContract(data: NewContract) {
  const result = await db.insert(contracts).values({
    ...data,
    createdAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/leads');
  return result[0];
}

export async function updateContract(id: number, data: Partial<NewContract>) {
  const result = await db.update(contracts)
    .set(data)
    .where(eq(contracts.id, id))
    .returning();
  revalidatePath('/leads');
  return result[0];
}

// Claims
export async function getClaims(options: {
  page?: number;
  limit?: number;
  status?: ClaimStatus;
  state?: string;
} = {}) {
  const { page = 1, limit = 20, status, state } = options;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (status) conditions.push(eq(claims.status, status));
  if (state) conditions.push(eq(claims.state, state as State));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const result = await db.select({
    claim: claims,
    lead: leads,
    property: properties,
  })
    .from(claims)
    .leftJoin(leads, eq(claims.leadId, leads.id))
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .where(whereClause)
    .orderBy(desc(claims.createdAt))
    .limit(limit)
    .offset(offset);

  const countResult = await db.select({ count: count() })
    .from(claims)
    .where(whereClause);

  return {
    claims: result.map(r => ({ ...r.claim, lead: r.lead, property: r.property })),
    total: countResult[0].count,
    page,
    totalPages: Math.ceil(countResult[0].count / limit),
  };
}

export async function createClaim(data: NewClaim) {
  const result = await db.insert(claims).values({
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/claims');
  revalidatePath('/leads');
  revalidatePath('/');
  return result[0];
}

export async function updateClaim(id: number, data: Partial<NewClaim>) {
  const result = await db.update(claims)
    .set({ ...data, updatedAt: new Date().toISOString() })
    .where(eq(claims.id, id))
    .returning();
  revalidatePath('/claims');
  revalidatePath('/leads');
  revalidatePath('/');
  return result[0];
}

// Tasks
export async function getTasks(options: {
  page?: number;
  limit?: number;
  status?: TaskStatus;
  priority?: number;
  leadId?: number;
} = {}) {
  const { page = 1, limit = 20, status, priority, leadId } = options;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (status) conditions.push(eq(tasks.status, status));
  if (priority) conditions.push(eq(tasks.priority, priority));
  if (leadId) conditions.push(eq(tasks.leadId, leadId));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const result = await db.select({
    task: tasks,
    lead: leads,
    property: properties,
  })
    .from(tasks)
    .leftJoin(leads, eq(tasks.leadId, leads.id))
    .leftJoin(properties, eq(leads.propertyId, properties.id))
    .where(whereClause)
    .orderBy(tasks.dueDate, tasks.priority)
    .limit(limit)
    .offset(offset);

  const countResult = await db.select({ count: count() })
    .from(tasks)
    .where(whereClause);

  return {
    tasks: result.map(r => ({ ...r.task, lead: r.lead, property: r.property })),
    total: countResult[0].count,
    page,
    totalPages: Math.ceil(countResult[0].count / limit),
  };
}

export async function createTask(data: NewTask) {
  const result = await db.insert(tasks).values({
    ...data,
    createdAt: new Date().toISOString(),
  }).returning();
  revalidatePath('/tasks');
  revalidatePath('/leads');
  return result[0];
}

export async function updateTask(id: number, data: Partial<NewTask>) {
  const updates: Record<string, unknown> = { ...data };
  if (data.status === 'completed') {
    updates.completedAt = new Date().toISOString();
  }

  const result = await db.update(tasks)
    .set(updates)
    .where(eq(tasks.id, id))
    .returning();
  revalidatePath('/tasks');
  revalidatePath('/leads');
  return result[0];
}

export async function deleteTask(id: number) {
  await db.delete(tasks).where(eq(tasks.id, id));
  revalidatePath('/tasks');
  revalidatePath('/leads');
}

// Reports
export async function getConversionStats() {
  const totalProperties = await db.select({ count: count() }).from(properties);
  const totalLeads = await db.select({ count: count() }).from(leads);
  const contractsSigned = await db.select({ count: count() }).from(contracts).where(eq(contracts.contractStatus, 'signed'));
  const claimsPaid = await db.select({ count: count() }).from(claims).where(eq(claims.status, 'paid'));

  return {
    properties: totalProperties[0].count,
    leads: totalLeads[0].count,
    contracts: contractsSigned[0].count,
    paidClaims: claimsPaid[0].count,
  };
}

export async function getRevenueByState() {
  const result = await db.select({
    state: claims.state,
    totalRevenue: sum(claims.ourFeeAmount),
    claimCount: count(),
  })
    .from(claims)
    .where(eq(claims.status, 'paid'))
    .groupBy(claims.state);

  return result;
}

export async function getAverageClaimValue() {
  const result = await db.select({
    state: claims.state,
    avgValue: sql<number>`AVG(${claims.approvedAmount})`,
    avgFee: sql<number>`AVG(${claims.ourFeeAmount})`,
  })
    .from(claims)
    .where(eq(claims.status, 'paid'))
    .groupBy(claims.state);

  return result;
}

// Scrape logs
export async function getRecentScrapes(limit = 10) {
  const result = await db.select()
    .from(stateScrapeLog)
    .orderBy(desc(stateScrapeLog.startedAt))
    .limit(limit);

  return result;
}
