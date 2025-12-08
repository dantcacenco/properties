'use client';

import { useState, useMemo } from 'react';

export type SortDirection = 'asc' | 'desc' | null;

export interface SortState {
  column: string | null;
  direction: SortDirection;
}

export function useTableSort<T>(data: T[], defaultSort?: { column: keyof T; direction: SortDirection }) {
  const [sortState, setSortState] = useState<SortState>({
    column: defaultSort?.column as string || null,
    direction: defaultSort?.direction || null,
  });

  const handleSort = (column: string) => {
    setSortState((prev) => {
      if (prev.column !== column) {
        // New column: start with ascending
        return { column, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        // Second click: descending
        return { column, direction: 'desc' };
      }
      // Third click: reset
      return { column: null, direction: null };
    });
  };

  const sortedData = useMemo(() => {
    if (!sortState.column || !sortState.direction) {
      return data;
    }

    return [...data].sort((a, b) => {
      const aVal = getNestedValue(a, sortState.column!);
      const bVal = getNestedValue(b, sortState.column!);

      // Handle null/undefined
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return sortState.direction === 'asc' ? 1 : -1;
      if (bVal == null) return sortState.direction === 'asc' ? -1 : 1;

      // Compare values
      let comparison = 0;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal;
      } else if (typeof aVal === 'string' && typeof bVal === 'string') {
        comparison = aVal.localeCompare(bVal, undefined, { numeric: true, sensitivity: 'base' });
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }

      return sortState.direction === 'asc' ? comparison : -comparison;
    });
  }, [data, sortState]);

  return {
    sortedData,
    sortState,
    handleSort,
  };
}

// Helper to get nested values like "property.ownerName"
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((acc, part) => acc?.[part], obj);
}
