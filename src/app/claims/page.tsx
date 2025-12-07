import { getClaims } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ClaimsTable } from '@/components/claims/claims-table';
import { ClaimsFilters } from '@/components/claims/claims-filters';
import { claimStatuses } from '@/lib/db/schema';

interface Props {
  searchParams: Promise<{
    page?: string;
    status?: string;
    state?: string;
  }>;
}

export default async function ClaimsPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = parseInt(params.page || '1');
  const status = params.status as typeof claimStatuses[number] | undefined;
  const state = params.state;

  const { claims, total, totalPages } = await getClaims({
    page,
    limit: 20,
    status,
    state: state as 'NC' | 'SC' | 'WV' | undefined,
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Claims Tracker</h1>
        <p className="text-muted-foreground">
          Monitor and manage claims filed with state agencies
        </p>
      </div>

      <ClaimsFilters />

      <Card>
        <CardHeader>
          <CardTitle>All Claims ({total})</CardTitle>
          <CardDescription>
            Track the status of your filed claims
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ClaimsTable
            claims={claims}
            page={page}
            totalPages={totalPages}
            total={total}
          />
        </CardContent>
      </Card>
    </div>
  );
}
