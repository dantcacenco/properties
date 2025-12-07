import { getRecentScrapes } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { formatDateTime, stateInfo } from '@/lib/utils';
import { ExportDataButton } from '@/components/settings/export-data-button';
import { RunScraperButton } from '@/components/settings/run-scraper-button';
import { Database, Download, RefreshCw, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

export default async function SettingsPage() {
  const recentScrapes = await getRecentScrapes();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Configure your CRM and manage data
        </p>
      </div>

      {/* State Configurations */}
      <Card>
        <CardHeader>
          <CardTitle>State Configurations</CardTitle>
          <CardDescription>
            Fee limits and requirements for each state
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-3">
            {Object.entries(stateInfo).map(([state, info]) => (
              <div key={state} className="p-4 border rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Badge variant="outline" className="font-mono text-lg">
                    {state}
                  </Badge>
                </div>
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-muted-foreground">Maximum Fee</p>
                    <p className="font-medium">{info.maxFee}</p>
                  </div>
                  {info.waitingPeriod && (
                    <div>
                      <p className="text-muted-foreground">Waiting Period</p>
                      <p className="font-medium text-yellow-600">
                        {info.waitingPeriod} months
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-muted-foreground">Requirements</p>
                    <ul className="list-disc list-inside text-xs mt-1">
                      {info.requirements.map((req, i) => (
                        <li key={i}>{req}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Data Scrapers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Data Scrapers
          </CardTitle>
          <CardDescription>
            Import property data from state unclaimed property databases
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <RunScraperButton state="NC" />
            <RunScraperButton state="SC" />
            <RunScraperButton state="WV" />
          </div>

          <Separator />

          <div>
            <h4 className="text-sm font-medium mb-3">Recent Scrape Runs</h4>
            {recentScrapes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No scrape runs yet. Run a scraper to import property data.
              </p>
            ) : (
              <div className="space-y-2">
                {recentScrapes.map((scrape) => (
                  <div
                    key={scrape.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      {scrape.status === 'completed' ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : scrape.status === 'failed' ? (
                        <XCircle className="h-4 w-4 text-red-500" />
                      ) : (
                        <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />
                      )}
                      <Badge variant="outline" className="font-mono">
                        {scrape.state}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {formatDateTime(scrape.startedAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span>{scrape.recordsFound || 0} found</span>
                      <span className="text-green-600">{scrape.newRecords || 0} new</span>
                      <Badge
                        variant={
                          scrape.status === 'completed'
                            ? 'default'
                            : scrape.status === 'failed'
                            ? 'destructive'
                            : 'secondary'
                        }
                      >
                        {scrape.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Data Export */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Data Export
          </CardTitle>
          <CardDescription>
            Export your data for backup or analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <ExportDataButton type="properties" label="Export Properties" />
            <ExportDataButton type="leads" label="Export Leads" />
            <ExportDataButton type="contacts" label="Export Contacts" />
            <ExportDataButton type="claims" label="Export Claims" />
          </div>
        </CardContent>
      </Card>

      {/* Database Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Database Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Database Type</p>
              <p className="font-medium">SQLite (local file)</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Location</p>
              <p className="font-mono text-sm">data/unclaimed-property.db</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Important Notes */}
      <Card className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-yellow-700 dark:text-yellow-500">
            <AlertTriangle className="h-5 w-5" />
            Important Compliance Notes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="text-sm space-y-2">
            <li className="flex items-start gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-500 mt-2" />
              <span>
                <strong>NC:</strong> You must be a licensed Private Investigator and register annually with the NC Dept of State Treasurer ($100 fee).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-500 mt-2" />
              <span>
                <strong>SC:</strong> You cannot contact property owners until 24 months after the property was reported to the state.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-yellow-500 mt-2" />
              <span>
                Always keep records of all interactions and contracts for compliance purposes.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
