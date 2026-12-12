// apps/web/src/components/EmptyAreaState.tsx
import Link from 'next/link';

type Props = {
  areaName: string;
  newTaskHref: string;
};

export function EmptyAreaState({ areaName, newTaskHref }: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <span className="text-4xl" aria-hidden>🌱</span>
      <h3 className="mt-3 text-base font-semibold text-slate-900">
        Nenhuma tarefa em “{areaName}” ainda
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Comece adicionando a primeira tarefa desta área para montar seu checklist.
      </p>
      <Link
        href={newTaskHref}
        className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        + Adicionar primeira tarefa
      </Link>
    </div>
  );
}