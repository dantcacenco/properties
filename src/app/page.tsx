import { getDashboardStats, getLeadsByStatus, getLeadsByState, getRecentActivity, getUpcomingTasks, getMonthlyRevenue } from './actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCurrency, formatDate, leadStatusLabels, leadStatusColors, priorityLabels, priorityColors } from '@/lib/utils';
import { DollarSign, Users, FileText, TrendingUp, Clock, AlertCircle } from 'lucide-react';
import { RevenueChart } from '@/components/dashboard/revenue-chart';
import { PipelineFunnel } from '@/components/dashboard/pipeline-funnel';
import Link from 'next/link';

export default async function Dashboard() {
  const [stats, leadsByStatus, leadsByState, recentActivity, upcomingTasks, monthlyRevenue] = await Promise.all([
    getDashboardStats(),
    getLeadsByStatus(),
    getLeadsByState(),
    getRecentActivity(),
    getUpcomingTasks(),
    getMonthlyRevenue(),
  ]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your unclaimed property finder business
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalLeads}</div>
            <p className="text-xs text-muted-foreground">
              Across NC, SC, WV
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Claims</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeClaims}</div>
            <p className="text-xs text-muted-foreground">
              In progress with states
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Contracts</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingContracts}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting signatures
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue This Month</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(Number(stats.revenueThisMonth))}</div>
            <p className="text-xs text-muted-foreground">
              YTD: {formatCurrency(Number(stats.revenueThisYear))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Revenue Chart */}
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Revenue Trend</CardTitle>
            <CardDescription>Monthly revenue for the current year</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <RevenueChart data={monthlyRevenue} />
          </CardContent>
        </Card>

        {/* Pipeline Funnel */}
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Pipeline Overview</CardTitle>
            <CardDescription>Leads by status</CardDescription>
          </CardHeader>
          <CardContent>
            <PipelineFunnel data={leadsByStatus} />
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Leads by State */}
        <Card>
          <CardHeader>
            <CardTitle>Leads by State</CardTitle>
            <CardDescription>Distribution across states</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {leadsByState.length === 0 ? (
                <p className="text-sm text-muted-foreground">No leads yet</p>
              ) : (
                leadsByState.map((item) => (
                  <div key={item.state || 'unknown'} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono">
                        {item.state || 'N/A'}
                      </Badge>
                      <span className="text-sm font-medium">{item.count} leads</span>
                    </div>
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming Tasks</CardTitle>
              <CardDescription>Due in the next 7 days</CardDescription>
            </div>
            <Link href="/tasks" className="text-sm text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming tasks</p>
              ) : (
                upcomingTasks.slice(0, 5).map((task) => (
                  <div key={task.id} className="flex items-start gap-3">
                    <AlertCircle className={`h-4 w-4 mt-0.5 ${
                      task.priority <= 2 ? 'text-red-500' : 'text-yellow-500'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{task.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Due: {formatDate(task.dueDate)}
                      </p>
                    </div>
                    <Badge className={priorityColors[task.priority]} variant="secondary">
                      {priorityLabels[task.priority]}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest interactions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivity.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recent activity</p>
              ) : (
                recentActivity.slice(0, 5).map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3">
                    <div className="h-2 w-2 mt-2 rounded-full bg-primary" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {activity.title || 'Interaction'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {activity.description || 'No details'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(activity.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
