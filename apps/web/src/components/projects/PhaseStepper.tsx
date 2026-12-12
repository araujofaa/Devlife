'use client';

import { CheckCircle2, Circle, Clock } from 'lucide-react';
import type { ProjectPhase } from '@/lib/api/projects';
import {
  PHASE_ORDER,
  PHASE_LABEL,
  isParallelPhase,
  type PhaseType,
} from '@/lib/projectPhases';

export function PhaseStepper({ phases }: { phases: ProjectPhase[] }) {
  const byType = new Map(phases.map((p) => [p.type, p]));

  return (
    <ol className="flex gap-2 overflow-x-auto rounded-xl border bg-white p-2 dark:border-gray-700 dark:bg-gray-800">
      {PHASE_ORDER.map((type) => {
        const phase = byType.get(type as string);
        const pct = phase ? Math.round(phase.progress.pct * 100) : 0;
        const status = phase?.status ?? 'not_started';
        const parallel = isParallelPhase(type);

        return (
          <li
            key={type}
            className={`min-w-[170px] flex-1 rounded-lg px-3 py-2 ${
              parallel
                ? 'border-l-4 border-dashed border-sky-300 dark:border-sky-500'
                : ''
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium dark:text-gray-100">
              <PhaseIcon status={status} />
              <span>{PHASE_LABEL[type as PhaseType]}</span>
              {parallel && (
                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                  paralelo
                </span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-gray-100 dark:bg-gray-700">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
              {phase?.progress.done ?? 0}/{phase?.progress.total ?? 0} tarefas
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function PhaseIcon({ status }: { status: string }) {
  if (status === 'completed')
    return <CheckCircle2 className="size-4 text-emerald-600" />;
  if (status === 'in_progress')
    return <Clock className="size-4 text-sky-600" />; // 🆕 Ícone de relógio em vez de girar
  return <Circle className="size-4 text-gray-300 dark:text-gray-600" />;
}