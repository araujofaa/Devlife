'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useCreateProject } from '@/hooks/useProjects';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@devlife/api-client';
import type { Category } from '@/lib/api/projects';

type Props = { open: boolean; onClose: () => void; };

export function CreateProjectModal({ open, onClose }: Props) {
  const router = useRouter();
  const create = useCreateProject();
  
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(''); // 🆕
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  // 🆕 Busca as categorias para o select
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
      const project = await create.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        category_id: categoryId || undefined, // 🆕
        due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      onClose();
      router.push(`/projects/${project.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? err.message ?? 'Erro ao criar projeto');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold dark:text-gray-100">Novo projeto</h2>
          <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Nome</label>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Rebranding Q1" maxLength={200} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Descrição <span className="text-xs text-gray-400">(opcional)</span></label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Objetivo do projeto em uma frase" className="w-full resize-none rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* 🆕 Select de Categoria */}
            <div>
              <label className="mb-1 block text-sm font-medium dark:text-gray-200">Área de Atuação</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
                <option value="">Nenhuma</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium dark:text-gray-200">Prazo final <span className="text-xs text-gray-400">(opcional)</span></label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
            </div>
          </div>

          <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-700 dark:bg-sky-900/30 dark:text-sky-200">
            Serão criadas as 5 fases do PMBOK com 23 tarefas iniciais.
          </p>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">Cancelar</button>
            <button type="submit" disabled={create.isPending} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {create.isPending ? 'Criando…' : 'Criar projeto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}