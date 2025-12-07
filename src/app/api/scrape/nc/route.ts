import { NextResponse } from 'next/server';
import { scrapeNC } from '@/lib/scrapers/nc';

export async function POST() {
  try {
    const result = await scrapeNC();

    if (result.success) {
      return NextResponse.json({
        message: `Scrape completed. Found ${result.recordsFound} records (${result.newRecords} new, ${result.updatedRecords} updated)`,
        ...result,
      });
    } else {
      return NextResponse.json(
        { message: `Scrape failed: ${result.errors}`, ...result },
        { status: 500 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { message: 'Scrape failed', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST to run the NC scraper' });
}
