'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus } from 'lucide-react';
import { createInteraction } from '@/app/actions';
import { interactionTypes, interactionDirections, interactionOutcomes, type Contact } from '@/lib/db/schema';

interface AddInteractionDialogProps {
  leadId: number;
  contacts: Contact[];
}

export function AddInteractionDialog({ leadId, contacts }: AddInteractionDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState({
    contactId: '',
    interactionType: 'call' as typeof interactionTypes[number],
    direction: 'outbound' as typeof interactionDirections[number],
    subject: '',
    notes: '',
    outcome: '' as typeof interactionOutcomes[number] | '',
    scheduledFollowup: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      await createInteraction({
        leadId,
        contactId: formData.contactId ? parseInt(formData.contactId) : null,
        interactionType: formData.interactionType,
        direction: formData.direction,
        subject: formData.subject || null,
        notes: formData.notes || null,
        outcome: formData.outcome || null,
        scheduledFollowup: formData.scheduledFollowup || null,
      });

      setOpen(false);
      setFormData({
        contactId: '',
        interactionType: 'call',
        direction: 'outbound',
        subject: '',
        notes: '',
        outcome: '',
        scheduledFollowup: '',
      });
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Interaction
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Log Interaction</DialogTitle>
            <DialogDescription>
              Record a communication with a contact for this lead.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={formData.interactionType}
                  onValueChange={(v) => setFormData({ ...formData, interactionType: v as typeof interactionTypes[number] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {interactionTypes.map((type) => (
                      <SelectItem key={type} value={type} className="capitalize">
                        {type.replace('_', ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Direction</Label>
                <Select
                  value={formData.direction}
                  onValueChange={(v) => setFormData({ ...formData, direction: v as typeof interactionDirections[number] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {interactionDirections.map((dir) => (
                      <SelectItem key={dir} value={dir} className="capitalize">
                        {dir}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Contact</Label>
              <Select
                value={formData.contactId}
                onValueChange={(v) => setFormData({ ...formData, contactId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a contact" />
                </SelectTrigger>
                <SelectContent>
                  {contacts.map((contact) => (
                    <SelectItem key={contact.id} value={contact.id.toString()}>
                      {contact.firstName} {contact.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Brief description of the interaction"
              />
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Details about the conversation..."
                rows={4}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Outcome</Label>
                <Select
                  value={formData.outcome}
                  onValueChange={(v) => setFormData({ ...formData, outcome: v as typeof interactionOutcomes[number] })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select outcome" />
                  </SelectTrigger>
                  <SelectContent>
                    {interactionOutcomes.map((outcome) => (
                      <SelectItem key={outcome} value={outcome} className="capitalize">
                        {outcome.replace('_', ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Follow-up Date</Label>
                <Input
                  type="datetime-local"
                  value={formData.scheduledFollowup}
                  onChange={(e) => setFormData({ ...formData, scheduledFollowup: e.target.value })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Interaction'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
