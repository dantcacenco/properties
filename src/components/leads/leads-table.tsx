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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatCurrency, formatDate, leadStatusLabels, leadStatusColors, priorityLabels, priorityColors } from '@/lib/utils';
import { MoreHorizontal, Eye, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import type { Lead, Property } from '@/lib/db/schema';

// State unclaimed property search URLs
const stateSearchUrls: Record<string, string> = {
  NC: 'https://www.nccash.com/en/Property/SearchIndex',
  SC: 'https://southcarolina.findyourunclaimedproperty.com/',
  WV: 'https://wvsto.gov/unclaimedproperty/search',
};

interface LeadsTableProps {
  leads: (Lead & { property: Property | null })[];
  page: number;
  totalPages: number;
  total: number;
}

export function LeadsTable({ leads, page, totalPages, total }: LeadsTableProps) {
  const router = useRouter();
  const { sortedData, sortState, handleSort } = useTableSort(leads);

  return (
    <div className="space-y-4">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                column="property.ownerName"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Owner
              </SortableTableHead>
              <SortableTableHead
                column="property.state"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                State
              </SortableTableHead>
              <TableHead>Source</TableHead>
              <SortableTableHead
                column="status"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Status
              </SortableTableHead>
              <SortableTableHead
                column="priority"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Priority
              </SortableTableHead>
              <SortableTableHead
                column="estimatedValue"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Value
              </SortableTableHead>
              <SortableTableHead
                column="potentialFee"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Potential Fee
              </SortableTableHead>
              <SortableTableHead
                column="createdAt"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Created
              </SortableTableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  No leads found. Create leads from the Properties page.
                </TableCell>
              </TableRow>
            ) : (
              sortedData.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell>
                    <Link href={`/leads/${lead.id}`} className="hover:underline">
                      <div>
                        <p className="font-medium">{lead.property?.ownerName || 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">
                          {lead.property?.ownerCity}, {lead.property?.ownerState}
                        </p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {lead.property?.state || 'N/A'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {lead.property?.sourceUrl ? (
                      <a
                        href={lead.property.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                      >
                        View
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : lead.property?.state ? (
                      <a
                        href={stateSearchUrls[lead.property.state] || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary text-sm"
                        title={`Search ${lead.property.state} unclaimed property`}
                      >
                        Search
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge className={leadStatusColors[lead.status]} variant="secondary">
                      {leadStatusLabels[lead.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={priorityColors[lead.priority]} variant="secondary">
                      {priorityLabels[lead.priority]}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {formatCurrency(lead.estimatedValue)}
                  </TableCell>
                  <TableCell className="text-green-600 font-medium">
                    {formatCurrency(lead.potentialFee)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(lead.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => router.push(`/leads/${lead.id}`)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
            Showing {(page - 1) * 50 + 1} - {Math.min(page * 50, total)} of {total}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => router.push(`/leads?page=${page - 1}&view=table`)}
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
              onClick={() => router.push(`/leads?page=${page + 1}&view=table`)}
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
