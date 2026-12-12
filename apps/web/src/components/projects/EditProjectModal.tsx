'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useUpdateProject } from '@/hooks/useProjects';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@devlife/api-client';
import type { Project, Category } from '@/lib/api/projects';

type Props = { open: boolean; onClose: () => void; project: Project; };

export function EditProjectModal({ open, onClose, project }: Props) {
  const update = useUpdateProject(project.id);
  
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description || '');
  const [categoryId, setCategoryId] = useState(project.category_id || '');
  const [error, setError] = useState<string | null>(null);

  // Sincroniza o estado caso o modal seja aberto após uma atualização
  useEffect(() => {
    if (open) {
      setName(project.name);
      setDescription(project.description || '');
      setCategoryId(project.category_id || '');
      setError(null);
    }
  }, [open, project]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await apiClient.get<Category[]>('/categories');
      return res.success ? res.data : [];
    },
    enabled: open,
  });

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Informe um nome');
      return;
    }
    try {
      await update.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        category_id: categoryId || null,
      });
      onClose();
    } catch (err: any) {
      setError(err.message ?? 'Erro ao editar projeto');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold dark:text-gray-100">Editar projeto</h2>
          <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Nome</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Descrição <span className="text-xs text-gray-400">(opcional)</span></label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full resize-none rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Área de Atuação</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
              <option value="">Nenhuma</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-gray-500">Ao alterar a área, todas as tarefas deste projeto serão atualizadas automaticamente.</p>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">Cancelar</button>
            <button type="submit" disabled={update.isPending} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {update.isPending ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}