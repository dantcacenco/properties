import { NextRequest, NextResponse } from 'next/server';
import { db, initializeDatabase } from '@/lib/db';
import { contacts } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    initializeDatabase();
    const { id } = await params;
    const contactId = parseInt(id);
    const { type, url } = await request.json();

    if (!type || !url) {
      return NextResponse.json({ error: 'Missing type or url' }, { status: 400 });
    }

    // Get current contact
    const contact = db
      .select()
      .from(contacts)
      .where(eq(contacts.id, contactId))
      .get();

    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    // Update the verified URL and remove from potential list
    const updateData: Record<string, any> = {};

    if (type === 'instagram') {
      updateData.instagramUrl = url;
      // Remove from potential list
      if (contact.potentialInstagramUrls) {
        try {
          const potential = JSON.parse(contact.potentialInstagramUrls);
          const filtered = potential.filter((p: any) => p.url !== url);
          updateData.potentialInstagramUrls = filtered.length > 0 ? JSON.stringify(filtered) : null;
        } catch {
          updateData.potentialInstagramUrls = null;
        }
      }
    } else if (type === 'facebook') {
      updateData.facebookUrl = url;
      // Remove from potential list
      if (contact.potentialFacebookUrls) {
        try {
          const potential = JSON.parse(contact.potentialFacebookUrls);
          const filtered = potential.filter((p: any) => p.url !== url);
          updateData.potentialFacebookUrls = filtered.length > 0 ? JSON.stringify(filtered) : null;
        } catch {
          updateData.potentialFacebookUrls = null;
        }
      }
    }

    db.update(contacts)
      .set(updateData)
      .where(eq(contacts.id, contactId))
      .run();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error verifying social profile:', error);
    return NextResponse.json({ error: 'Failed to verify' }, { status: 500 });
  }
}
