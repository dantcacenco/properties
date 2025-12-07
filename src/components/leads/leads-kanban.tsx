'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { formatCurrency, leadStatusLabels, leadStatusColors, priorityColors } from '@/lib/utils';
import { updateLeadStatus } from '@/app/actions';
import type { Lead, Property, LeadStatus } from '@/lib/db/schema';
import Link from 'next/link';

interface LeadsKanbanProps {
  leadsByStatus: Record<string, (Lead & { property: Property | null })[]>;
  statusCounts: { status: string; count: number }[];
}

const kanbanColumns: LeadStatus[] = [
  'new',
  'researching',
  'contacted',
  'interested',
  'contract_sent',
  'contract_signed',
  'claim_filed',
  'claim_approved',
  'paid',
  'closed_lost',
];

export function LeadsKanban({ leadsByStatus, statusCounts }: LeadsKanbanProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const getStatusCount = (status: string) => {
    const item = statusCounts.find((s) => s.status === status);
    return item?.count || 0;
  };

  const handleDragStart = (e: React.DragEvent, leadId: number) => {
    e.dataTransfer.setData('leadId', leadId.toString());
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, newStatus: LeadStatus) => {
    e.preventDefault();
    const leadId = parseInt(e.dataTransfer.getData('leadId'));

    startTransition(async () => {
      await updateLeadStatus(leadId, newStatus);
      router.refresh();
    });
  };

  return (
    <ScrollArea className="w-full">
      <div className="flex gap-4 pb-4" style={{ minWidth: 'max-content' }}>
        {kanbanColumns.map((status) => (
          <div
            key={status}
            className="w-72 flex-shrink-0"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, status)}
          >
            <Card className="h-full">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">
                    {leadStatusLabels[status]}
                  </CardTitle>
                  <Badge variant="secondary" className="rounded-full">
                    {getStatusCount(status)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {(leadsByStatus[status] || []).length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No leads
                  </p>
                ) : (
                  (leadsByStatus[status] || []).map((lead) => (
                    <Link key={lead.id} href={`/leads/${lead.id}`}>
                      <div
                        draggable
                        onDragStart={(e) => handleDragStart(e, lead.id)}
                        className={`p-3 rounded-lg border bg-card hover:bg-accent cursor-pointer transition-colors ${
                          isPending ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <p className="font-medium text-sm truncate">
                            {lead.property?.ownerName || 'Unknown Owner'}
                          </p>
                          <Badge
                            variant="outline"
                            className={`text-xs ${priorityColors[lead.priority]}`}
                          >
                            P{lead.priority}
                          </Badge>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">State</span>
                            <Badge variant="outline" className="font-mono text-xs">
                              {lead.property?.state || 'N/A'}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Value</span>
                            <span className="font-medium">
                              {formatCurrency(lead.estimatedValue)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Fee</span>
                            <span className="text-green-600 font-medium">
                              {formatCurrency(lead.potentialFee)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
