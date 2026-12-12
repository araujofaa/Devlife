'use client';

import Link from 'next/link';
import { Calendar } from 'lucide-react';
import type { Project } from '@/lib/api/projects';

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  active: { label: 'Ativo', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  paused: { label: 'Pausado', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  completed: { label: 'Concluído', className: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
  cancelled: { label: 'Cancelado', className: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
};

export function ProjectCard({ project }: { project: Project }) {
  const pct = Math.round(project.progress.pct * 100);
  const badge = STATUS_BADGE[project.status] ?? STATUS_BADGE.active;

  return (
    <Link href={`/projects/${project.id}`} className="group block rounded-xl border bg-white p-4 transition hover:border-blue-300 hover:shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-blue-600 dark:text-gray-100">{project.name}</h3>
          {project.description && <p className="mt-1 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">{project.description}</p>}
        </div>
        <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>{badge.label}</span>
      </div>

      {/* 🆕 Tag da Categoria */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {project.category && (
          <span className="rounded px-2 py-0.5 text-[10px] font-medium text-white" style={{ backgroundColor: project.category.color }}>
            {project.category.name}
          </span>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>Progresso</span>
          <span className="font-medium">{pct}%</span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-gray-100 dark:bg-gray-700">
          <div className="h-full rounded bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {project.due_date && (
        <div className="mt-3 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
          <Calendar className="size-3.5" />
          <span>Prazo: {new Date(project.due_date).toLocaleDateString('pt-BR')}</span>
        </div>
      )}
    </Link>
  );
}