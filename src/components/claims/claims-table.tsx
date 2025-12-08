'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
import { formatCurrency, formatDate, claimStatusLabels, claimStatusColors } from '@/lib/utils';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import type { Claim, Lead, Property } from '@/lib/db/schema';

interface ClaimsTableProps {
  claims: (Claim & { lead: Lead | null; property: Property | null })[];
  page: number;
  totalPages: number;
  total: number;
}

export function ClaimsTable({ claims, page, totalPages, total }: ClaimsTableProps) {
  const router = useRouter();
  const { sortedData, sortState, handleSort } = useTableSort(claims);

  return (
    <div className="space-y-4">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                column="claimNumber"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Claim #
              </SortableTableHead>
              <SortableTableHead
                column="property.ownerName"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Lead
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
                column="status"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Status
              </SortableTableHead>
              <SortableTableHead
                column="filedDate"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Filed
              </SortableTableHead>
              <SortableTableHead
                column="approvedAmount"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Approved Amount
              </SortableTableHead>
              <SortableTableHead
                column="ourFeeAmount"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Our Fee
              </SortableTableHead>
              <SortableTableHead
                column="paymentReceivedDate"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Payment Date
              </SortableTableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  No claims found. Claims are created from leads with signed contracts.
                </TableCell>
              </TableRow>
            ) : (
              sortedData.map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell className="font-mono">
                    {claim.claimNumber || `#${claim.id}`}
                  </TableCell>
                  <TableCell>
                    {claim.lead ? (
                      <Link
                        href={`/leads/${claim.lead.id}`}
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        {claim.property?.ownerName || `Lead #${claim.lead.id}`}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {claim.state}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={claimStatusColors[claim.status]} variant="secondary">
                      {claimStatusLabels[claim.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(claim.filedDate)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {claim.approvedAmount ? formatCurrency(claim.approvedAmount) : '-'}
                  </TableCell>
                  <TableCell className="font-medium text-green-600">
                    {claim.ourFeeAmount ? formatCurrency(claim.ourFeeAmount) : '-'}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {claim.paymentReceivedDate ? formatDate(claim.paymentReceivedDate) : '-'}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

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
              onClick={() => router.push(`/claims?page=${page - 1}`)}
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
              onClick={() => router.push(`/claims?page=${page + 1}`)}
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
