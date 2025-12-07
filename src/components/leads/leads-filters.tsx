'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { leadStatuses, states } from '@/lib/db/schema';
import { leadStatusLabels } from '@/lib/utils';
import { X } from 'lucide-react';

export function LeadsFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentStatus = searchParams.get('status') || '';
  const currentState = searchParams.get('state') || '';
  const currentView = searchParams.get('view') || 'kanban';

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    router.push(`/leads?${params.toString()}`);
  };

  const clearFilters = () => {
    const params = new URLSearchParams();
    params.set('view', currentView);
    router.push(`/leads?${params.toString()}`);
  };

  const hasFilters = currentStatus || currentState;

  return (
    <div className="flex flex-wrap gap-4">
      <Select value={currentStatus} onValueChange={(v) => updateFilter('status', v)}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Filter by status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          {leadStatuses.map((status) => (
            <SelectItem key={status} value={status}>
              {leadStatusLabels[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={currentState} onValueChange={(v) => updateFilter('state', v)}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Filter by state" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All States</SelectItem>
          {states.map((state) => (
            <SelectItem key={state} value={state}>
              {state}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasFilters && (
        <Button variant="outline" onClick={clearFilters}>
          <X className="h-4 w-4 mr-2" />
          Clear Filters
        </Button>
      )}
    </div>
  );
}
