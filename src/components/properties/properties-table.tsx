'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/use-table-sort';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatCurrency, formatDate, calculateFee, isSCPropertyEligible, getSCEligibilityDate } from '@/lib/utils';
import { MoreHorizontal, Plus, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import type { Property } from '@/lib/db/schema';
import { createLeadFromProperty } from '@/app/actions';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface PropertiesTableProps {
  properties: Property[];
  page: number;
  totalPages: number;
  total: number;
}

export function PropertiesTable({ properties, page, totalPages, total }: PropertiesTableProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [isPending, startTransition] = useTransition();
  const { sortedData, sortState, handleSort } = useTableSort(properties);

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === properties.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(properties.map((p) => p.id)));
    }
  };

  const handleCreateLead = async (propertyId: number) => {
    startTransition(async () => {
      try {
        await createLeadFromProperty(propertyId);
        router.refresh();
      } catch (error) {
        console.error('Failed to create lead:', error);
      }
    });
  };

  const handleBulkCreateLeads = async () => {
    startTransition(async () => {
      for (const id of selectedIds) {
        try {
          await createLeadFromProperty(id);
        } catch (error) {
          console.error(`Failed to create lead for property ${id}:`, error);
        }
      }
      setSelectedIds(new Set());
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
          <span className="text-sm font-medium">
            {selectedIds.size} properties selected
          </span>
          <Button size="sm" onClick={handleBulkCreateLeads} disabled={isPending}>
            <Plus className="h-4 w-4 mr-1" />
            Create Leads
          </Button>
          <Button size="sm" variant="outline" onClick={() => setSelectedIds(new Set())}>
            Clear Selection
          </Button>
        </div>
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <Checkbox
                  checked={selectedIds.size === properties.length && properties.length > 0}
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <SortableTableHead
                column="ownerName"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Owner
              </SortableTableHead>
              <SortableTableHead
                column="state"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                State
              </SortableTableHead>
              <SortableTableHead
                column="propertyType"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Type
              </SortableTableHead>
              <SortableTableHead
                column="reportedValue"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Value
              </SortableTableHead>
              <TableHead>Est. Fee</TableHead>
              <SortableTableHead
                column="holderName"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Holder
              </SortableTableHead>
              <SortableTableHead
                column="dateReported"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Reported
              </SortableTableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  No properties found. Try adjusting your filters or run a scraper.
                </TableCell>
              </TableRow>
            ) : (
              sortedData.map((property) => {
                const feeInfo = calculateFee(property.state, property.reportedValue || 0);
                const scEligible = property.state === 'SC' ? isSCPropertyEligible(property.dateReported) : true;
                const scEligibilityDate = property.state === 'SC' ? getSCEligibilityDate(property.dateReported) : null;

                return (
                  <TableRow key={property.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(property.id)}
                        onCheckedChange={() => toggleSelect(property.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{property.ownerName}</p>
                        <p className="text-xs text-muted-foreground">
                          {property.ownerCity}, {property.ownerState}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant="outline" className="font-mono">
                          {property.state}
                        </Badge>
                        {!scEligible && (
                          <Tooltip>
                            <TooltipTrigger>
                              <AlertTriangle className="h-4 w-4 text-yellow-500" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>SC 24-month waiting period</p>
                              <p>Eligible: {scEligibilityDate ? formatDate(scEligibilityDate.toISOString()) : 'N/A'}</p>
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {property.propertyType || 'Unknown'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(property.reportedValue)}
                    </TableCell>
                    <TableCell>
                      <Tooltip>
                        <TooltipTrigger>
                          <span className={feeInfo.capped ? 'text-yellow-600' : ''}>
                            {formatCurrency(feeInfo.fee)}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{feeInfo.percentage.toFixed(1)}% fee</p>
                          {feeInfo.capped && <p className="text-yellow-500">NC $1,000 cap applied</p>}
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="max-w-[150px] truncate">
                      {property.holderName || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(property.dateReported)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleCreateLead(property.id)}>
                            <Plus className="h-4 w-4 mr-2" />
                            Create Lead
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * 20 + 1} - {Math.min(page * 20, total)} of {total}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => router.push(`/properties?page=${page - 1}`)}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="text-sm">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => router.push(`/properties?page=${page + 1}`)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
