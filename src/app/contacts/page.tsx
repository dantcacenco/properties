import { getContacts } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ContactsTable } from '@/components/contacts/contacts-table';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';

interface Props {
  searchParams: Promise<{
    page?: string;
    search?: string;
  }>;
}

export default async function ContactsPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = parseInt(params.page || '1');
  const search = params.search;

  const { contacts, total, totalPages } = await getContacts({
    page,
    limit: 20,
    search,
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Contacts</h1>
        <p className="text-muted-foreground">
          Manage contacts across all your leads
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Contacts ({total})</CardTitle>
          <CardDescription>
            Search by name, email, or phone number
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ContactsTable
            contacts={contacts}
            page={page}
            totalPages={totalPages}
            total={total}
          />
        </CardContent>
      </Card>
    </div>
  );
}
