'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Phone, Mail, MapPin, Star, Instagram, Facebook, Linkedin, ExternalLink, Check, X } from 'lucide-react';
import type { Contact } from '@/lib/db/schema';

interface SocialProfile {
  url: string;
  username: string;
  displayName?: string;
}

interface LeadContactsListProps {
  contacts: Contact[];
  leadId: number;
}

function parseSocialProfiles(jsonString: string | null): SocialProfile[] {
  if (!jsonString) return [];
  try {
    return JSON.parse(jsonString);
  } catch {
    return [];
  }
}

export function LeadContactsList({ contacts, leadId }: LeadContactsListProps) {
  const [verifying, setVerifying] = useState<{ contactId: number; type: 'instagram' | 'facebook'; url: string } | null>(null);

  const handleVerify = async (contactId: number, type: 'instagram' | 'facebook', url: string) => {
    try {
      const response = await fetch(`/api/contacts/${contactId}/verify-social`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, url }),
      });
      if (response.ok) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to verify social profile:', error);
    }
  };

  const handleReject = async (contactId: number, type: 'instagram' | 'facebook', url: string) => {
    try {
      const response = await fetch(`/api/contacts/${contactId}/reject-social`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, url }),
      });
      if (response.ok) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to reject social profile:', error);
    }
  };

  if (contacts.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No contacts yet. Contacts are created automatically from property data or can be added manually.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {contacts.map((contact) => {
        const potentialInstagram = parseSocialProfiles(contact.potentialInstagramUrls as string | null);
        const potentialFacebook = parseSocialProfiles(contact.potentialFacebookUrls as string | null);
        const hasPotentialProfiles = potentialInstagram.length > 0 || potentialFacebook.length > 0;
        const hasVerifiedProfiles = contact.instagramUrl || contact.facebookUrl || contact.linkedinUrl;

        return (
          <div key={contact.id} className="p-4 border rounded-lg space-y-3">
            <div className="flex items-start justify-between">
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

                {/* Verified Social Profiles */}
                {hasVerifiedProfiles && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {contact.instagramUrl && (
                      <a
                        href={contact.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 px-2 py-1 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs hover:opacity-90"
                      >
                        <Instagram className="h-3 w-3" />
                        Instagram
                        <Check className="h-3 w-3" />
                      </a>
                    )}
                    {contact.facebookUrl && (
                      <a
                        href={contact.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 px-2 py-1 rounded-md bg-blue-600 text-white text-xs hover:opacity-90"
                      >
                        <Facebook className="h-3 w-3" />
                        Facebook
                        <Check className="h-3 w-3" />
                      </a>
                    )}
                    {contact.linkedinUrl && (
                      <a
                        href={contact.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 px-2 py-1 rounded-md bg-blue-700 text-white text-xs hover:opacity-90"
                      >
                        <Linkedin className="h-3 w-3" />
                        LinkedIn
                        <Check className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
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

            {/* Potential Social Profiles to verify */}
            {hasPotentialProfiles && (
              <div className="border-t pt-3 mt-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  Potential Social Profiles (click to verify)
                </p>

                {potentialInstagram.length > 0 && (
                  <div className="mb-2">
                    <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                      <Instagram className="h-3 w-3" /> Instagram ({potentialInstagram.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {potentialInstagram.map((profile, idx) => (
                        <div key={idx} className="flex items-center gap-0.5">
                          <a
                            href={profile.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-2 py-0.5 rounded bg-muted hover:bg-muted/80 flex items-center gap-1"
                            title={profile.displayName || profile.username}
                          >
                            @{profile.username}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-green-600 hover:text-green-700 hover:bg-green-100"
                            onClick={() => handleVerify(contact.id, 'instagram', profile.url)}
                            title="This is the right profile"
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-red-600 hover:text-red-700 hover:bg-red-100"
                            onClick={() => handleReject(contact.id, 'instagram', profile.url)}
                            title="Not the right profile"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {potentialFacebook.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                      <Facebook className="h-3 w-3" /> Facebook ({potentialFacebook.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {potentialFacebook.map((profile, idx) => (
                        <div key={idx} className="flex items-center gap-0.5">
                          <a
                            href={profile.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-2 py-0.5 rounded bg-muted hover:bg-muted/80 flex items-center gap-1"
                            title={profile.displayName || profile.username}
                          >
                            {profile.displayName || profile.username}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-green-600 hover:text-green-700 hover:bg-green-100"
                            onClick={() => handleVerify(contact.id, 'facebook', profile.url)}
                            title="This is the right profile"
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0 text-red-600 hover:text-red-700 hover:bg-red-100"
                            onClick={() => handleReject(contact.id, 'facebook', profile.url)}
                            title="Not the right profile"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
