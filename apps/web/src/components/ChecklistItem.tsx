// apps/web/src/components/ChecklistItem.tsx
'use client';

import { useState, useTransition } from 'react';

export type ChecklistTask = {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | Date | null;
  completed: boolean;
};

type Props = {
  task: ChecklistTask;
  onToggle: (id: string, completed: boolean) => Promise<void> | void;
};

export function ChecklistItem({ task, onToggle }: Props) {
  const [optimistic, setOptimistic] = useState(task.completed);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const next = !optimistic;
    setOptimistic(next); // otimista
    startTransition(async () => {
      try {
        await onToggle(task.id, next);
      } catch {
        setOptimistic(!next); // rollback em caso de erro
      }
    });
  }

  const due = task.dueDate ? new Date(task.dueDate) : null;
  const overdue = due && !optimistic && due < new Date();

  return (
    <li
      className={[
        'flex items-start gap-3 rounded-lg border p-3 transition',
        optimistic ? 'border-slate-200 bg-slate-50' : 'border-slate-200 bg-white',
        isPending ? 'opacity-70' : '',
      ].join(' ')}
    >
      <input
        type="checkbox"
        checked={optimistic}
        onChange={handleToggle}
        disabled={isPending}
        className="mt-1 h-5 w-5 cursor-pointer rounded border-slate-300 accent-emerald-600"
        aria-label={`Marcar "${task.title}" como ${optimistic ? 'pendente' : 'concluída'}`}
      />
      <div className="flex-1">
        <p
          className={[
            'text-sm font-medium',
            optimistic ? 'text-slate-400 line-through' : 'text-slate-900',
          ].join(' ')}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="mt-0.5 text-xs text-slate-500">{task.description}</p>
        )}
        {due && (
          <p
            className={[
              'mt-1 text-xs',
              overdue ? 'font-semibold text-red-600' : 'text-slate-500',
            ].join(' ')}
          >
            {overdue ? '⚠️ Vencida em ' : '📅 '}
            {due.toLocaleDateString('pt-BR')}
          </p>
        )}
      </div>
    </li>
  );
}