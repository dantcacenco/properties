'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import type { SortDirection } from '@/hooks/use-table-sort';

interface SortableTableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  column: string;
  currentColumn: string | null;
  direction: SortDirection;
  onSort: (column: string) => void;
  children: React.ReactNode;
}

export function SortableTableHead({
  column,
  currentColumn,
  direction,
  onSort,
  children,
  className,
  ...props
}: SortableTableHeadProps) {
  const isActive = currentColumn === column;

  return (
    <th
      className={cn(
        "h-12 px-4 text-left align-middle font-medium text-muted-foreground cursor-pointer select-none hover:bg-muted/50 transition-colors",
        isActive && "text-foreground",
        className
      )}
      onClick={() => onSort(column)}
      {...props}
    >
      <div className="flex items-center gap-1">
        {children}
        <span className="ml-1">
          {isActive && direction === 'asc' ? (
            <ArrowUp className="h-4 w-4" />
          ) : isActive && direction === 'desc' ? (
            <ArrowDown className="h-4 w-4" />
          ) : (
            <ArrowUpDown className="h-4 w-4 opacity-30" />
          )}
        </span>
      </div>
    </th>
  );
}
