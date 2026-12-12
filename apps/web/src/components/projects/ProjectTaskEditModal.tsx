'use client';

import { useState, useEffect } from 'react';
import { X, Calendar, Flag, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useUpdateTaskDetails } from '@/hooks/useProjects';
import type { ProjectTask, ProjectMember } from '@/lib/api/projects';

type Props = {
  open: boolean;
  onClose: () => void;
  projectId: string;
  task: ProjectTask | null;
  phaseStartDate: string | null;
  phaseDueDate: string | null;
  members: ProjectMember[];
};

export function ProjectTaskEditModal({ open, onClose, projectId, task, phaseStartDate, phaseDueDate, members }: Props) {
  const update = useUpdateTaskDetails(projectId);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  useEffect(() => {
    if (open && task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setPriority(task.priority);
      setDueDate(task.due_date ? new Date(task.due_date).toISOString().split('T')[0] : '');
      setAssigneeId(task.assignee_id || '');
    }
  }, [open, task]);

  if (!open || !task) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { toast.error('O título é obrigatório'); return; }

    const payload: any = {
      title: title.trim(),
      description: description.trim() || null,
      priority,
      due_date: dueDate ? new Date(dueDate + 'T12:00:00Z').toISOString() : null,
      assignee_id: assigneeId || null,
    };

    update.mutate({ taskId: task.id, payload }, {
      onSuccess: () => { toast.success('Tarefa atualizada!'); onClose(); }
    });
  };

  const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toISOString().split('T')[0];
  };

  const minDate = formatDateForInput(phaseStartDate);
  const maxDate = formatDateForInput(phaseDueDate);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold dark:text-gray-100 flex items-center gap-2">
            <Flag className="size-5 text-blue-500" /> Editar Tarefa
          </h2>
          <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Título</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Descrição <span className="text-xs text-gray-400">(opcional)</span></label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full resize-none rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium dark:text-gray-200">Responsável</label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 size-4 text-gray-400" />
              <select 
                value={assigneeId} 
                onChange={(e) => setAssigneeId(e.target.value)} 
                className="w-full rounded-lg border bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="">Nenhum</option>
                {/* 🆕 Corrigido para exibir o nome do User */}
                {members && members.map(m => (
                  <option key={m.id} value={m.id}>{m.user.name} {m.role ? `(${m.role})` : ''}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium dark:text-gray-200">Prioridade</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as any)} className="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium dark:text-gray-200">Data Limite</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 size-4 text-gray-400" />
                <input 
                  type="date" 
                  value={dueDate} 
                  onChange={(e) => setDueDate(e.target.value)} 
                  min={minDate} 
                  max={maxDate} 
                  className="w-full rounded-lg border bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" 
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-gray-100 dark:border-gray-700 mt-6">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700">Cancelar</button>
            <button type="submit" disabled={update.isPending} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
              {update.isPending ? 'Salvando…' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}