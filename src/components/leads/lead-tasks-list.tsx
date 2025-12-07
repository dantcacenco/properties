'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { formatDate, priorityLabels, priorityColors, taskStatusLabels } from '@/lib/utils';
import { updateTask } from '@/app/actions';
import type { Task } from '@/lib/db/schema';
import { Clock, Trash2 } from 'lucide-react';

interface LeadTasksListProps {
  tasks: Task[];
}

export function LeadTasksList({ tasks }: LeadTasksListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (tasks.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No tasks yet. Add a task to track what needs to be done.
      </p>
    );
  }

  const handleToggleComplete = (task: Task) => {
    startTransition(async () => {
      const newStatus = task.status === 'completed' ? 'pending' : 'completed';
      await updateTask(task.id, { status: newStatus });
      router.refresh();
    });
  };

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  // Sort tasks: pending first, then by due date, then completed
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (a.status !== 'completed' && b.status === 'completed') return -1;
    if (a.dueDate && b.dueDate) {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    return 0;
  });

  return (
    <div className="space-y-3">
      {sortedTasks.map((task) => (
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
            <div className="flex items-center gap-2 text-sm">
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
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge className={priorityColors[task.priority]} variant="secondary">
              {priorityLabels[task.priority]}
            </Badge>
            <Badge variant="outline">
              {taskStatusLabels[task.status]}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  );
}
