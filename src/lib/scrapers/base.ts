import { db } from '@/lib/db';
import { properties, stateScrapeLog, type State, type PropertyType } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export interface ScrapedProperty {
  ownerName: string;
  ownerAddress?: string;
  ownerCity?: string;
  ownerState?: string;
  ownerZip?: string;
  propertyType?: PropertyType;
  reportedValue?: number;
  holderName?: string;
  dateReported?: string;
  propertyId?: string;
  sourceUrl?: string;
}

export interface ScrapeResult {
  success: boolean;
  recordsFound: number;
  newRecords: number;
  updatedRecords: number;
  errors?: string;
}

export async function startScrapeLog(state: State) {
  const result = await db.insert(stateScrapeLog).values({
    state,
    startedAt: new Date().toISOString(),
    status: 'running',
  }).returning();
  return result[0];
}

export async function completeScrapeLog(
  logId: number,
  result: Omit<ScrapeResult, 'success'>
) {
  await db.update(stateScrapeLog)
    .set({
      completedAt: new Date().toISOString(),
      recordsFound: result.recordsFound,
      newRecords: result.newRecords,
      updatedRecords: result.updatedRecords,
      errors: result.errors,
      status: 'completed',
    })
    .where(eq(stateScrapeLog.id, logId));
}

export async function failScrapeLog(logId: number, error: string) {
  await db.update(stateScrapeLog)
    .set({
      completedAt: new Date().toISOString(),
      errors: error,
      status: 'failed',
    })
    .where(eq(stateScrapeLog.id, logId));
}

export async function saveProperty(state: State, property: ScrapedProperty): Promise<'new' | 'updated' | 'existing'> {
  // Check if property already exists based on propertyId or owner name + holder
  const existing = await db.select()
    .from(properties)
    .where(
      and(
        eq(properties.state, state),
        property.propertyId
          ? eq(properties.propertyId, property.propertyId)
          : and(
              eq(properties.ownerName, property.ownerName),
              eq(properties.holderName, property.holderName || '')
            )
      )
    )
    .limit(1);

  if (existing.length > 0) {
    // Update if value changed
    if (existing[0].reportedValue !== property.reportedValue) {
      await db.update(properties)
        .set({
          reportedValue: property.reportedValue,
          scrapedAt: new Date().toISOString(),
        })
        .where(eq(properties.id, existing[0].id));
      return 'updated';
    }
    return 'existing';
  }

  // Insert new property
  await db.insert(properties).values({
    state,
    ownerName: property.ownerName,
    ownerAddress: property.ownerAddress || null,
    ownerCity: property.ownerCity || null,
    ownerState: property.ownerState || null,
    ownerZip: property.ownerZip || null,
    propertyType: property.propertyType || null,
    reportedValue: property.reportedValue || null,
    holderName: property.holderName || null,
    dateReported: property.dateReported || null,
    propertyId: property.propertyId || null,
    sourceUrl: property.sourceUrl || null,
    scrapedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  });

  return 'new';
}

// Rate limiting helper
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
