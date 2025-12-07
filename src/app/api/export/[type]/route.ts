import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { properties, leads, contacts, claims } from '@/lib/db/schema';

type ExportType = 'properties' | 'leads' | 'contacts' | 'claims';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  const { type } = await params;

  if (!['properties', 'leads', 'contacts', 'claims'].includes(type)) {
    return NextResponse.json({ error: 'Invalid export type' }, { status: 400 });
  }

  try {
    let data: Record<string, unknown>[] = [];
    let headers: string[] = [];

    switch (type as ExportType) {
      case 'properties':
        data = await db.select().from(properties);
        headers = [
          'id', 'state', 'owner_name', 'owner_address', 'owner_city',
          'owner_state', 'owner_zip', 'property_type', 'reported_value',
          'holder_name', 'date_reported', 'property_id', 'source_url',
          'scraped_at', 'created_at'
        ];
        break;

      case 'leads':
        data = await db.select().from(leads);
        headers = [
          'id', 'property_id', 'status', 'priority', 'estimated_value',
          'potential_fee', 'notes', 'assigned_to', 'created_at', 'updated_at'
        ];
        break;

      case 'contacts':
        data = await db.select().from(contacts);
        headers = [
          'id', 'lead_id', 'contact_type', 'first_name', 'last_name',
          'email', 'phone', 'address', 'city', 'state', 'zip',
          'relationship_to_owner', 'is_primary', 'created_at'
        ];
        break;

      case 'claims':
        data = await db.select().from(claims);
        headers = [
          'id', 'lead_id', 'contract_id', 'state', 'claim_number',
          'filed_date', 'status', 'approved_amount', 'our_fee_amount',
          'payment_received_date', 'denial_reason', 'notes',
          'created_at', 'updated_at'
        ];
        break;
    }

    // Convert to CSV
    const csvRows = [headers.join(',')];

    for (const row of data) {
      const values = headers.map((header) => {
        const key = header.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        const value = row[key as keyof typeof row];
        if (value === null || value === undefined) return '';
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return String(value);
      });
      csvRows.push(values.join(','));
    }

    const csv = csvRows.join('\n');

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${type}-export-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}
