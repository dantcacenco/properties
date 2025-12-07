import { getLeads, getLeadsByStatus } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LeadsKanban } from '@/components/leads/leads-kanban';
import { LeadsTable } from '@/components/leads/leads-table';
import { LeadsFilters } from '@/components/leads/leads-filters';
import { leadStatuses } from '@/lib/db/schema';

interface Props {
  searchParams: Promise<{
    page?: string;
    status?: string;
    view?: string;
  }>;
}

export default async function LeadsPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = parseInt(params.page || '1');
  const status = params.status as typeof leadStatuses[number] | undefined;
  const view = params.view || 'kanban';

  const [leadsData, statusCounts] = await Promise.all([
    getLeads({ page, limit: 50, status }),
    getLeadsByStatus(),
  ]);

  // Group leads by status for Kanban view
  const leadsByStatus: Record<string, typeof leadsData.leads> = {};
  leadStatuses.forEach((s) => {
    leadsByStatus[s] = leadsData.leads.filter((l) => l.status === s);
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Leads Pipeline</h1>
          <p className="text-muted-foreground">
            Manage your leads from initial contact to payment
          </p>
        </div>
      </div>

      <LeadsFilters />

      <Tabs defaultValue={view} className="space-y-4">
        <TabsList>
          <TabsTrigger value="kanban">Kanban Board</TabsTrigger>
          <TabsTrigger value="table">Table View</TabsTrigger>
        </TabsList>

        <TabsContent value="kanban" className="space-y-4">
          <LeadsKanban leadsByStatus={leadsByStatus} statusCounts={statusCounts} />
        </TabsContent>

        <TabsContent value="table">
          <Card>
            <CardHeader>
              <CardTitle>All Leads</CardTitle>
              <CardDescription>
                {leadsData.total} leads total
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LeadsTable
                leads={leadsData.leads}
                page={page}
                totalPages={leadsData.totalPages}
                total={leadsData.total}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
