'use client';

import { useState } from 'react';
import { Plus, Trash2, Flag, CheckCircle2, Circle } from 'lucide-react';
import { useCreateMilestone, useUpdateMilestone, useDeleteMilestone } from '@/hooks/useProjects';
import type { Milestone } from '@/lib/api/projects';

export function MilestoneSection({ projectId, milestones }: { projectId: string, milestones: Milestone[] }) {
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  
  const create = useCreateMilestone(projectId);
  const update = useUpdateMilestone(projectId);
  const remove = useDeleteMilestone(projectId);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    
    create.mutate({ title: title.trim(), date: new Date(date + 'T12:00:00Z').toISOString() }, {
      onSuccess: () => {
        setTitle('');
        setDate('');
        setIsAdding(false);
      }
    });
  };

  return (
    <div className="pt-2">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
        <Flag className="size-4 text-emerald-500" /> Marcos do Projeto
      </h3>
      
      <ul className="space-y-2 mb-3">
        {milestones.map(m => (
          <li key={m.id} className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900/50 p-2 rounded-md group border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition-colors">
            <button onClick={() => update.mutate({ milestoneId: m.id, payload: { reached: !m.reached } })} className="text-gray-400 hover:text-emerald-500 transition-colors shrink-0">
              {m.reached ? <CheckCircle2 className="size-5 text-emerald-500" /> : <Circle className="size-5" />}
            </button>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-medium ${m.reached ? 'line-through text-gray-400 dark:text-gray-500' : 'dark:text-gray-200'}`}>{m.title}</p>
              <p className="text-xs text-gray-500">{new Date(m.date).toLocaleDateString('pt-BR')}</p>
            </div>
            <button onClick={() => { if(confirm('Excluir marco?')) remove.mutate(m.id) }} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1 shrink-0">
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
        {milestones.length === 0 && !isAdding && (
          <p className="text-xs text-gray-400 italic">Nenhum marco definido.</p>
        )}
      </ul>

      {isAdding ? (
        <form onSubmit={handleAdd} className="flex flex-wrap md:flex-nowrap items-center gap-2 bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg">
          <input autoFocus type="text" placeholder="Título do marco (ex: Aprovação do MVP)" value={title} onChange={e => setTitle(e.target.value)} className="flex-1 min-w-[200px] text-sm border-b border-blue-500 outline-none bg-transparent px-1 py-1 dark:text-gray-100" />
          <input type="date" value={date} onChange={e => setDate(e.target.value)} className="text-sm border-b border-gray-300 dark:border-gray-600 outline-none bg-transparent px-1 py-1 dark:text-gray-100" required />
          <div className="flex gap-2">
            <button type="button" onClick={() => setIsAdding(false)} className="text-xs text-gray-500 hover:text-gray-700">Cancelar</button>
            <button type="submit" disabled={create.isPending || !title || !date} className="text-xs bg-emerald-600 text-white px-2 py-1 rounded disabled:opacity-50">Salvar</button>
          </div>
        </form>
      ) : (
        <button onClick={() => setIsAdding(true)} className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline transition-all">
          <Plus className="size-3.5" /> Adicionar marco
        </button>
      )}
    </div>
  );
}