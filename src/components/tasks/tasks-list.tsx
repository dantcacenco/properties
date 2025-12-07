'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { formatDate, priorityLabels, priorityColors, taskStatusLabels } from '@/lib/utils';
import { updateTask, deleteTask } from '@/app/actions';
import type { Task, Lead, Property } from '@/lib/db/schema';
import { Clock, ChevronLeft, ChevronRight, Trash2, ExternalLink } from 'lucide-react';

interface TasksListProps {
  tasks: (Task & { lead: Lead | null; property: Property | null })[];
  page: number;
  totalPages: number;
  total: number;
}

export function TasksList({ tasks, page, totalPages, total }: TasksListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleToggleComplete = (task: Task) => {
    startTransition(async () => {
      const newStatus = task.status === 'completed' ? 'pending' : 'completed';
      await updateTask(task.id, { status: newStatus });
      router.refresh();
    });
  };

  const handleDelete = (taskId: number) => {
    startTransition(async () => {
      await deleteTask(taskId);
      router.refresh();
    });
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  if (tasks.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No tasks found. Create a task to get started.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            className={`flex items-start gap-3 p-4 border rounded-lg ${
              task.status === 'completed' ? 'opacity-60 bg-muted/30' : ''
            } ${isOverdue(task.dueDate) && task.status !== 'completed' ? 'border-red-500/50' : ''}`}
          >
            <Checkbox
              checked={task.status === 'completed'}
              onCheckedChange={() => handleToggleComplete(task)}
              disabled={isPending}
              className="mt-1"
            />

            <div className="flex-1 space-y-1">
              <p className={`font-medium ${task.status === 'completed' ? 'line-through' : ''}`}>
                {task.title}
              </p>
              {task.description && (
                <p className="text-sm text-muted-foreground">{task.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {task.dueDate && (
                  <span className={`flex items-center gap-1 ${
                    isOverdue(task.dueDate) && task.status !== 'completed'
                      ? 'text-red-500'
                      : 'text-muted-foreground'
                  }`}>
                    <Clock className="h-3 w-3" />
                    Due: {formatDate(task.dueDate)}
                  </span>
                )}
                {task.lead && (
                  <Link
                    href={`/leads/${task.lead.id}`}
                    className="flex items-center gap-1 text-primary hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {task.property?.ownerName || `Lead #${task.lead.id}`}
                  </Link>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge className={priorityColors[task.priority]} variant="secondary">
                {priorityLabels[task.priority]}
              </Badge>
              <Badge variant="outline">
                {taskStatusLabels[task.status]}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDelete(task.id)}
                disabled={isPending}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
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
              onClick={() => router.push(`/tasks?page=${page - 1}`)}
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
              onClick={() => router.push(`/tasks?page=${page + 1}`)}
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
