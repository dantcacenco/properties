import { getTasks } from '../actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TasksList } from '@/components/tasks/tasks-list';
import { TasksFilters } from '@/components/tasks/tasks-filters';
import { AddGlobalTaskDialog } from '@/components/tasks/add-global-task-dialog';
import { taskStatuses } from '@/lib/db/schema';

interface Props {
  searchParams: Promise<{
    page?: string;
    status?: string;
    priority?: string;
  }>;
}

export default async function TasksPage({ searchParams }: Props) {
  const params = await searchParams;
  const page = parseInt(params.page || '1');
  const status = params.status as typeof taskStatuses[number] | undefined;
  const priority = params.priority ? parseInt(params.priority) : undefined;

  const { tasks, total, totalPages } = await getTasks({
    page,
    limit: 20,
    status,
    priority,
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground">
            Manage your to-do items and reminders
          </p>
        </div>
        <AddGlobalTaskDialog />
      </div>

      <TasksFilters />

      <Card>
        <CardHeader>
          <CardTitle>All Tasks ({total})</CardTitle>
          <CardDescription>
            Tasks sorted by due date and priority
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TasksList
            tasks={tasks}
            page={page}
            totalPages={totalPages}
            total={total}
          />
        </CardContent>
      </Card>
    </div>
  );
}
