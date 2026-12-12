// apps/web/src/components/AreaSelector.tsx
'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

export type Area = {
  id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
  pendingCount?: number;
};

type Props = {
  areas: Area[];
  totalPending?: number;
};

export function AreaSelector({ areas, totalPending = 0 }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeId = searchParams.get('categoryId'); // null = "Todas"

  const options = useMemo<Area[]>(
    () => [
      { id: 'all', name: 'Todas as áreas', color: '#64748b', icon: '🗂️', pendingCount: totalPending },
      ...areas,
    ],
    [areas, totalPending]
  );

  function select(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id === 'all') params.delete('categoryId');
    else params.set('categoryId', id);
    router.push(`?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2" role="tablist" aria-label="Selecionar área">
      {options.map((area) => {
        const isActive = (area.id === 'all' && !activeId) || area.id === activeId;
        return (
          <button
            key={area.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => select(area.id)}
            className={[
              'flex min-w-[160px] flex-col items-start rounded-xl border p-4 text-left transition',
              'hover:border-slate-400 hover:shadow-sm',
              isActive
                ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                : 'border-slate-200 bg-white text-slate-900',
            ].join(' ')}
          >
            <span className="text-2xl" aria-hidden>{area.icon ?? '📋'}</span>
            <span className="mt-2 text-sm font-semibold">{area.name}</span>
            <span
              className={[
                'mt-1 text-xs',
                isActive ? 'text-slate-300' : 'text-slate-500',
              ].join(' ')}
            >
              {area.pendingCount ?? 0} pendente(s)
            </span>
            {area.color && (
              <span
                className="mt-2 h-1 w-8 rounded-full"
                style={{ backgroundColor: area.color }}
                aria-hidden
              />
            )}
          </button>
        );
      })}
    </div>
  );
}