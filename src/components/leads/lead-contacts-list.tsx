'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Phone, Mail, MapPin, Star } from 'lucide-react';
import type { Contact } from '@/lib/db/schema';

interface LeadContactsListProps {
  contacts: Contact[];
  leadId: number;
}

export function LeadContactsList({ contacts, leadId }: LeadContactsListProps) {
  if (contacts.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No contacts yet. Contacts are created automatically from property data or can be added manually.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {contacts.map((contact) => (
        <div key={contact.id} className="flex items-start justify-between p-4 border rounded-lg">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <p className="font-medium">
                {contact.firstName} {contact.lastName}
              </p>
              {contact.isPrimary && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Star className="h-3 w-3" />
                  Primary
                </Badge>
              )}
              <Badge variant="outline">
                {contact.contactType}
              </Badge>
            </div>

            {contact.relationshipToOwner && (
              <p className="text-sm text-muted-foreground">
                Relationship: {contact.relationshipToOwner}
              </p>
            )}

            <div className="flex flex-wrap gap-4 text-sm">
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  className="flex items-center gap-1 text-primary hover:underline"
                >
                  <Phone className="h-4 w-4" />
                  {contact.phone}
                </a>
              )}
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-1 text-primary hover:underline"
                >
                  <Mail className="h-4 w-4" />
                  {contact.email}
                </a>
              )}
              {contact.address && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {contact.address}, {contact.city}, {contact.state} {contact.zip}
                </span>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            {contact.phone && (
              <Button variant="outline" size="sm" asChild>
                <a href={`tel:${contact.phone}`}>
                  <Phone className="h-4 w-4" />
                </a>
              </Button>
            )}
            {contact.email && (
              <Button variant="outline" size="sm" asChild>
                <a href={`mailto:${contact.email}`}>
                  <Mail className="h-4 w-4" />
                </a>
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
