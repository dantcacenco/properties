'use client';

import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/utils';
import { Phone, Mail, MessageSquare, User, Send, ArrowRight, ArrowLeft } from 'lucide-react';
import type { Interaction, Contact } from '@/lib/db/schema';

interface LeadInteractionsListProps {
  interactions: Interaction[];
  contacts: Contact[];
}

const interactionIcons: Record<string, React.ReactNode> = {
  call: <Phone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  letter: <Send className="h-4 w-4" />,
  in_person: <User className="h-4 w-4" />,
  voicemail: <MessageSquare className="h-4 w-4" />,
  text: <MessageSquare className="h-4 w-4" />,
};

export function LeadInteractionsList({ interactions, contacts }: LeadInteractionsListProps) {
  if (interactions.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No interactions recorded yet. Add an interaction to track your communications.
      </p>
    );
  }

  const getContactName = (contactId: number | null) => {
    if (!contactId) return 'Unknown';
    const contact = contacts.find((c) => c.id === contactId);
    return contact ? `${contact.firstName} ${contact.lastName}` : 'Unknown';
  };

  return (
    <div className="space-y-4">
      {interactions.map((interaction) => (
        <div key={interaction.id} className="flex gap-4 p-4 border rounded-lg">
          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            {interactionIcons[interaction.interactionType] || <MessageSquare className="h-4 w-4" />}
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="capitalize">
                  {interaction.interactionType.replace('_', ' ')}
                </Badge>
                <Badge variant="secondary" className="flex items-center gap-1">
                  {interaction.direction === 'outbound' ? (
                    <ArrowRight className="h-3 w-3" />
                  ) : (
                    <ArrowLeft className="h-3 w-3" />
                  )}
                  {interaction.direction}
                </Badge>
                {interaction.outcome && (
                  <Badge variant="outline" className="capitalize">
                    {interaction.outcome.replace('_', ' ')}
                  </Badge>
                )}
              </div>
              <span className="text-sm text-muted-foreground">
                {formatDateTime(interaction.createdAt)}
              </span>
            </div>

            {interaction.subject && (
              <p className="font-medium">{interaction.subject}</p>
            )}

            {interaction.notes && (
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {interaction.notes}
              </p>
            )}

            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>Contact: {getContactName(interaction.contactId)}</span>
              {interaction.scheduledFollowup && (
                <span>Follow-up: {formatDateTime(interaction.scheduledFollowup)}</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
