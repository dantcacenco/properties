'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/utils';
import { ChevronLeft, ChevronRight, Phone, Mail, Search, Star, Pencil } from 'lucide-react';
import type { Contact, Lead, Property } from '@/lib/db/schema';
import { EditContactDialog } from './edit-contact-dialog';

interface ContactsTableProps {
  contacts: (Contact & { lead: Lead | null; property: Property | null })[];
  page: number;
  totalPages: number;
  total: number;
}

export function ContactsTable({ contacts, page, totalPages, total }: ContactsTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchValue, setSearchValue] = useState(searchParams.get('search') || '');
  const { sortedData, sortState, handleSort } = useTableSort(contacts);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchValue) params.set('search', searchValue);
    params.set('page', '1');
    router.push(`/contacts?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search contacts..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-10"
          />
        </div>
        <Button onClick={handleSearch}>Search</Button>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                column="lastName"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Name
              </SortableTableHead>
              <SortableTableHead
                column="contactType"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Type
              </SortableTableHead>
              <SortableTableHead
                column="phone"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Phone
              </SortableTableHead>
              <SortableTableHead
                column="email"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Email
              </SortableTableHead>
              <SortableTableHead
                column="city"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Location
              </SortableTableHead>
              <TableHead>Lead</TableHead>
              <SortableTableHead
                column="createdAt"
                currentColumn={sortState.column}
                direction={sortState.direction}
                onSort={handleSort}
              >
                Created
              </SortableTableHead>
              <TableHead className="w-12">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  No contacts found.
                </TableCell>
              </TableRow>
            ) : (
              sortedData.map((contact) => (
                <TableRow key={contact.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {contact.firstName} {contact.lastName}
                      </span>
                      {contact.isPrimary && (
                        <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {contact.contactType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {contact.phone ? (
                      <a
                        href={`tel:${contact.phone}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {contact.phone}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {contact.email ? (
                      <a
                        href={`mailto:${contact.email}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <Mail className="h-3 w-3" />
                        {contact.email}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {contact.city && contact.state
                      ? `${contact.city}, ${contact.state}`
                      : '-'}
                  </TableCell>
                  <TableCell>
                    {contact.lead ? (
                      <Link
                        href={`/leads/${contact.lead.id}`}
                        className="text-primary hover:underline"
                      >
                        {contact.property?.ownerName || `Lead #${contact.lead.id}`}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(contact.createdAt)}
                  </TableCell>
                  <TableCell>
                    <EditContactDialog
                      contact={contact}
                      onSuccess={() => router.refresh()}
                    />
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
              onClick={() => router.push(`/contacts?page=${page - 1}`)}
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
              onClick={() => router.push(`/contacts?page=${page + 1}`)}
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
