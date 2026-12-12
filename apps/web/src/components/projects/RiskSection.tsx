'use client';

import { useState } from 'react';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { useCreateRisk, useUpdateRisk, useDeleteRisk } from '@/hooks/useProjects';
import type { Risk } from '@/lib/api/projects';

const IMPACT_LABEL: Record<string, string> = { low: 'Baixo', medium: 'Médio', high: 'Alto' };
const IMPACT_COLOR: Record<string, string> = {
  low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  high: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};
const STATUS_LABEL: Record<string, string> = { open: 'Aberto', mitigated: 'Mitigado', occurred: 'Ocorreu' };

export function RiskSection({ projectId, risks }: { projectId: string, risks: Risk[] }) {
  const [isAdding, setIsAdding] = useState(false);
  const [description, setDescription] = useState('');
  const [impact, setImpact] = useState('medium');
  const [mitigation, setMitigation] = useState('');
  
  const create = useCreateRisk(projectId);
  const update = useUpdateRisk(projectId);
  const remove = useDeleteRisk(projectId);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    
    create.mutate({ description: description.trim(), impact, mitigation: mitigation.trim() || null }, {
      onSuccess: () => {
        setDescription('');
        setImpact('medium');
        setMitigation('');
        setIsAdding(false);
      }
    });
  };

  return (
    <div className="pt-2">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
        <AlertTriangle className="size-4 text-amber-500" /> Riscos Mapeados
      </h3>
      
      <ul className="space-y-3 mb-3">
        {risks.map(r => (
          <li key={r.id} className="flex flex-col gap-2 bg-gray-50 dark:bg-gray-900/50 p-3 rounded-md group border border-transparent hover:border-amber-200 dark:hover:border-amber-800 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${IMPACT_COLOR[r.impact]}`}>
                    Impacto: {IMPACT_LABEL[r.impact]}
                  </span>
                  <select value={r.status} onChange={e => update.mutate({ riskId: r.id, payload: { status: e.target.value as any } })} className="text-[10px] border rounded bg-transparent dark:text-gray-300 dark:border-gray-600 px-1 py-0.5 outline-none cursor-pointer">
                    <option value="open">{STATUS_LABEL.open}</option>
                    <option value="mitigated">{STATUS_LABEL.mitigated}</option>
                    <option value="occurred">{STATUS_LABEL.occurred}</option>
                  </select>
                </div>
                <p className="text-sm font-medium dark:text-gray-200">{r.description}</p>
                {r.mitigation && (
                  <p className="text-xs text-gray-500 mt-1"><strong className="text-gray-600 dark:text-gray-400">Ação:</strong> {r.mitigation}</p>
                )}
              </div>
              <button onClick={() => { if(confirm('Excluir risco?')) remove.mutate(r.id) }} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1 shrink-0">
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
        {risks.length === 0 && !isAdding && (
          <p className="text-xs text-gray-400 italic">Nenhum risco mapeado.</p>
        )}
      </ul>

      {isAdding ? (
        <form onSubmit={handleAdd} className="space-y-2 bg-gray-50 dark:bg-gray-900/50 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
          <input autoFocus type="text" placeholder="Descrição do risco (ex: Atraso do fornecedor)" value={description} onChange={e => setDescription(e.target.value)} className="w-full text-sm border-b border-blue-500 outline-none bg-transparent px-1 py-1 dark:text-gray-100" required />
          <div className="flex gap-2">
            <select value={impact} onChange={e => setImpact(e.target.value)} className="text-xs border rounded bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-gray-200 px-2 py-1 outline-none">
              <option value="low">Impacto Baixo</option>
              <option value="medium">Impacto Médio</option>
              <option value="high">Impacto Alto</option>
            </select>
          </div>
          <input type="text" placeholder="Plano de ação (opcional)" value={mitigation} onChange={e => setMitigation(e.target.value)} className="w-full text-xs border-b border-gray-300 dark:border-gray-600 outline-none bg-transparent px-1 py-1 dark:text-gray-100" />
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setIsAdding(false)} className="text-xs text-gray-500 hover:text-gray-700">Cancelar</button>
            <button type="submit" disabled={create.isPending || !description} className="text-xs bg-amber-600 text-white px-3 py-1 rounded disabled:opacity-50">Salvar</button>
          </div>
        </form>
      ) : (
        <button onClick={() => setIsAdding(true)} className="flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline transition-all">
          <Plus className="size-3.5" /> Adicionar risco
        </button>
      )}
    </div>
  );
}