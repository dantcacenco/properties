'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { leadStatuses, type LeadStatus } from '@/lib/db/schema';
import { leadStatusLabels, leadStatusColors } from '@/lib/utils';
import { updateLeadStatus } from '@/app/actions';
import { Badge } from '@/components/ui/badge';

interface LeadStatusSelectProps {
  leadId: number;
  currentStatus: LeadStatus;
}

export function LeadStatusSelect({ leadId, currentStatus }: LeadStatusSelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleStatusChange = (newStatus: LeadStatus) => {
    startTransition(async () => {
      await updateLeadStatus(leadId, newStatus);
      router.refresh();
    });
  };

  return (
    <Select value={currentStatus} onValueChange={handleStatusChange} disabled={isPending}>
      <SelectTrigger className="w-[180px]">
        <SelectValue>
          <Badge className={leadStatusColors[currentStatus]} variant="secondary">
            {leadStatusLabels[currentStatus]}
          </Badge>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {leadStatuses.map((status) => (
          <SelectItem key={status} value={status}>
            <Badge className={leadStatusColors[status]} variant="secondary">
              {leadStatusLabels[status]}
            </Badge>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
