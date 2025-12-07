import { getConversionStats, getRevenueByState, getAverageClaimValue, getMonthlyRevenue } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/utils';
import { RevenueChart } from '@/components/dashboard/revenue-chart';
import { TrendingUp, Building2, FileText, DollarSign, ArrowRight } from 'lucide-react';

export default async function ReportsPage() {
  const [conversionStats, revenueByState, avgClaimValue, monthlyRevenue] = await Promise.all([
    getConversionStats(),
    getRevenueByState(),
    getAverageClaimValue(),
    getMonthlyRevenue(),
  ]);

  // Calculate conversion rates
  const leadConversionRate = conversionStats.properties > 0
    ? (conversionStats.leads / conversionStats.properties * 100).toFixed(1)
    : '0';
  const contractConversionRate = conversionStats.leads > 0
    ? (conversionStats.contracts / conversionStats.leads * 100).toFixed(1)
    : '0';
  const paymentRate = conversionStats.contracts > 0
    ? (conversionStats.paidClaims / conversionStats.contracts * 100).toFixed(1)
    : '0';

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">
          Analytics and insights for your property finder business
        </p>
      </div>

      {/* Conversion Funnel */}
      <Card>
        <CardHeader>
          <CardTitle>Conversion Funnel</CardTitle>
          <CardDescription>Track your pipeline efficiency from properties to payments</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            {/* Properties */}
            <div className="text-center">
              <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                <Building2 className="h-10 w-10 text-primary" />
              </div>
              <p className="text-2xl font-bold">{conversionStats.properties}</p>
              <p className="text-sm text-muted-foreground">Properties</p>
            </div>

            <ArrowRight className="h-8 w-8 text-muted-foreground" />

            {/* Leads */}
            <div className="text-center">
              <div className="h-24 w-24 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mx-auto mb-2">
                <TrendingUp className="h-10 w-10 text-blue-600" />
              </div>
              <p className="text-2xl font-bold">{conversionStats.leads}</p>
              <p className="text-sm text-muted-foreground">Leads</p>
              <Badge variant="secondary" className="mt-1">{leadConversionRate}%</Badge>
            </div>

            <ArrowRight className="h-8 w-8 text-muted-foreground" />

            {/* Contracts */}
            <div className="text-center">
              <div className="h-24 w-24 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center mx-auto mb-2">
                <FileText className="h-10 w-10 text-yellow-600" />
              </div>
              <p className="text-2xl font-bold">{conversionStats.contracts}</p>
              <p className="text-sm text-muted-foreground">Contracts</p>
              <Badge variant="secondary" className="mt-1">{contractConversionRate}%</Badge>
            </div>

            <ArrowRight className="h-8 w-8 text-muted-foreground" />

            {/* Paid */}
            <div className="text-center">
              <div className="h-24 w-24 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-2">
                <DollarSign className="h-10 w-10 text-green-600" />
              </div>
              <p className="text-2xl font-bold">{conversionStats.paidClaims}</p>
              <p className="text-sm text-muted-foreground">Paid Claims</p>
              <Badge variant="secondary" className="mt-1">{paymentRate}%</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Revenue by State */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue by State</CardTitle>
            <CardDescription>Total revenue from paid claims by state</CardDescription>
          </CardHeader>
          <CardContent>
            {revenueByState.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No revenue data yet
              </p>
            ) : (
              <div className="space-y-4">
                {revenueByState.map((item) => (
                  <div key={item.state} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="font-mono text-lg">
                        {item.state}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {item.claimCount} claims
                      </span>
                    </div>
                    <span className="text-lg font-bold text-green-600">
                      {formatCurrency(Number(item.totalRevenue) || 0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Average Claim Value by State */}
        <Card>
          <CardHeader>
            <CardTitle>Average Claim Value by State</CardTitle>
            <CardDescription>Average approved amount and fee per claim</CardDescription>
          </CardHeader>
          <CardContent>
            {avgClaimValue.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No claim data yet
              </p>
            ) : (
              <div className="space-y-4">
                {avgClaimValue.map((item) => (
                  <div key={item.state} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline" className="font-mono text-lg">
                        {item.state}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Avg. Claim Value</p>
                        <p className="text-lg font-semibold">
                          {formatCurrency(Number(item.avgValue) || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Avg. Fee</p>
                        <p className="text-lg font-semibold text-green-600">
                          {formatCurrency(Number(item.avgFee) || 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly Revenue Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Revenue Trend</CardTitle>
          <CardDescription>Revenue from paid claims over the past year</CardDescription>
        </CardHeader>
        <CardContent>
          <RevenueChart data={monthlyRevenue} />
        </CardContent>
      </Card>

      {/* State-Specific Insights */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">NC</Badge>
              <CardTitle className="text-base">North Carolina</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="text-sm space-y-2 text-muted-foreground">
              <li>Max fee: 20% or $1,000 (whichever is less)</li>
              <li>Requires: Licensed Private Investigator</li>
              <li>Annual registration: $100</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">SC</Badge>
              <CardTitle className="text-base">South Carolina</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="text-sm space-y-2 text-muted-foreground">
              <li>Max fee: 15%</li>
              <li>24-month waiting period</li>
              <li>No additional licensing required</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">WV</Badge>
              <CardTitle className="text-base">West Virginia</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="text-sm space-y-2 text-muted-foreground">
              <li>No fee limit (market: 20-35%)</li>
              <li>No licensing requirements</li>
              <li>No waiting period</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
