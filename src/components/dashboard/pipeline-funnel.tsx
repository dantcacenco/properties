'use client';

import { leadStatusLabels, leadStatusColors } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface PipelineFunnelProps {
  data: { status: string; count: number }[];
}

const statusOrder = [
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

export function PipelineFunnel({ data }: PipelineFunnelProps) {
  const sortedData = [...data].sort(
    (a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status)
  );

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  return (
    <div className="space-y-2">
      {sortedData.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          No leads in pipeline yet
        </p>
      ) : (
        sortedData.map((item) => {
          const widthPercent = (item.count / maxCount) * 100;
          return (
            <div key={item.status} className="flex items-center gap-3">
              <div className="w-24 flex-shrink-0">
                <Badge
                  variant="secondary"
                  className={`text-xs ${leadStatusColors[item.status] || ''}`}
                >
                  {leadStatusLabels[item.status] || item.status}
                </Badge>
              </div>
              <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary/80 rounded-full transition-all duration-500"
                  style={{ width: `${widthPercent}%` }}
                />
              </div>
              <span className="w-8 text-sm font-medium text-right">{item.count}</span>
            </div>
          );
        })
      )}
    </div>
  );
}
