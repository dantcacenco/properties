import { notFound } from 'next/navigation';
import { getLeadById } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { formatCurrency, formatDate, formatDateTime, leadStatusLabels, leadStatusColors, priorityLabels, priorityColors, claimStatusLabels, claimStatusColors, stateInfo } from '@/lib/utils';
import { LeadStatusSelect } from '@/components/leads/lead-status-select';
import { LeadContactsList } from '@/components/leads/lead-contacts-list';
import { LeadInteractionsList } from '@/components/leads/lead-interactions-list';
import { LeadTasksList } from '@/components/leads/lead-tasks-list';
import { AddInteractionDialog } from '@/components/leads/add-interaction-dialog';
import { AddTaskDialog } from '@/components/leads/add-task-dialog';
import { ContactFinder } from '@/components/leads/contact-finder';
import { Building2, User, FileText, CheckSquare, Clock, DollarSign, AlertTriangle, Search } from 'lucide-react';
import Link from 'next/link';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function LeadDetailPage({ params }: Props) {
  const { id } = await params;
  const leadId = parseInt(id);

  if (isNaN(leadId)) {
    notFound();
  }

  const lead = await getLeadById(leadId);

  if (!lead) {
    notFound();
  }

  const stateRules = lead.property?.state ? stateInfo[lead.property.state] : null;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Link href="/leads" className="hover:underline">Leads</Link>
            <span>/</span>
            <span>#{lead.id}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            {lead.property?.ownerName || 'Unknown Owner'}
          </h1>
          <p className="text-muted-foreground">
            {lead.property?.ownerCity}, {lead.property?.ownerState} {lead.property?.ownerZip}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LeadStatusSelect leadId={lead.id} currentStatus={lead.status} />
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">State</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-lg font-mono">
                {lead.property?.state || 'N/A'}
              </Badge>
            </div>
            {stateRules && (
              <p className="text-xs text-muted-foreground mt-1">
                Max fee: {stateRules.maxFee}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estimated Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(lead.estimatedValue)}
            </div>
            <p className="text-xs text-muted-foreground">
              Property type: {lead.property?.propertyType || 'Unknown'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Potential Fee</CardTitle>
            <DollarSign className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(lead.potentialFee)}
            </div>
            <p className="text-xs text-muted-foreground">
              Based on state regulations
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Priority</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Badge className={`text-lg ${priorityColors[lead.priority]}`} variant="secondary">
              {priorityLabels[lead.priority]}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* State Requirements Alert */}
      {stateRules && stateRules.requirements.length > 0 && (
        <Card className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              {lead.property?.state} State Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="text-sm space-y-1">
              {stateRules.requirements.map((req, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" />
                  {req}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Main Content Tabs */}
      <Tabs defaultValue="contacts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="contacts" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Contacts ({lead.contacts.length})
          </TabsTrigger>
          <TabsTrigger value="interactions" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Interactions ({lead.interactions.length})
          </TabsTrigger>
          <TabsTrigger value="contracts" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Contracts ({lead.contracts.length})
          </TabsTrigger>
          <TabsTrigger value="claims" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Claims ({lead.claims.length})
          </TabsTrigger>
          <TabsTrigger value="tasks" className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4" />
            Tasks ({lead.tasks.length})
          </TabsTrigger>
          <TabsTrigger value="find-contacts" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            Find Contacts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contacts">
          <Card>
            <CardHeader>
              <CardTitle>Contacts</CardTitle>
              <CardDescription>People associated with this lead</CardDescription>
            </CardHeader>
            <CardContent>
              <LeadContactsList contacts={lead.contacts} leadId={lead.id} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="interactions">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Interaction History</CardTitle>
                <CardDescription>All communications and touchpoints</CardDescription>
              </div>
              <AddInteractionDialog
                leadId={lead.id}
                contacts={lead.contacts}
              />
            </CardHeader>
            <CardContent>
              <LeadInteractionsList interactions={lead.interactions} contacts={lead.contacts} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contracts">
          <Card>
            <CardHeader>
              <CardTitle>Contracts</CardTitle>
              <CardDescription>Signed agreements for this lead</CardDescription>
            </CardHeader>
            <CardContent>
              {lead.contracts.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">
                  No contracts yet. Create a contract when the client is ready to sign.
                </p>
              ) : (
                <div className="space-y-4">
                  {lead.contracts.map((contract) => (
                    <div key={contract.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">Contract #{contract.id}</p>
                        <p className="text-sm text-muted-foreground">
                          Fee: {contract.feePercentage}%
                          {contract.feeCap && ` (capped at ${formatCurrency(contract.feeCap)})`}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Date: {formatDate(contract.contractDate)}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        {contract.contractStatus}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="claims">
          <Card>
            <CardHeader>
              <CardTitle>Claims</CardTitle>
              <CardDescription>Filed claims with state agencies</CardDescription>
            </CardHeader>
            <CardContent>
              {lead.claims.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">
                  No claims filed yet. File a claim after the contract is signed.
                </p>
              ) : (
                <div className="space-y-4">
                  {lead.claims.map((claim) => (
                    <div key={claim.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">
                          Claim #{claim.claimNumber || claim.id}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          State: {claim.state} | Filed: {formatDate(claim.filedDate)}
                        </p>
                        {claim.approvedAmount && (
                          <p className="text-sm">
                            Approved: {formatCurrency(claim.approvedAmount)} |
                            Our Fee: {formatCurrency(claim.ourFeeAmount)}
                          </p>
                        )}
                      </div>
                      <Badge className={claimStatusColors[claim.status]} variant="secondary">
                        {claimStatusLabels[claim.status]}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Tasks</CardTitle>
                <CardDescription>To-do items for this lead</CardDescription>
              </div>
              <AddTaskDialog leadId={lead.id} />
            </CardHeader>
            <CardContent>
              <LeadTasksList tasks={lead.tasks} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="find-contacts">
          <ContactFinder
            ownerName={lead.property?.ownerName}
            city={lead.property?.ownerCity || undefined}
            state={lead.property?.ownerState || undefined}
          />
        </TabsContent>
      </Tabs>

      {/* Notes Section */}
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
          {lead.notes ? (
            <p className="whitespace-pre-wrap">{lead.notes}</p>
          ) : (
            <p className="text-muted-foreground">No notes yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
