'use client';

import { useState } from 'react';
import { X, UserPlus, Trash2, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import type { ProjectMember } from '@/lib/api/projects';
import { useCreateMember, useDeleteMember } from '@/hooks/useProjects';

type Props = { open: boolean; onClose: () => void; projectId: string; members: ProjectMember[]; };

export function TeamModal({ open, onClose, projectId, members }: Props) {
  const create = useCreateMember(projectId);
  const remove = useDeleteMember(projectId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    create.mutate({ email: email.trim(), role: role.trim() || null }, {
      onSuccess: () => { 
        setEmail(''); 
        setRole(''); 
        toast.success('Membro adicionado à equipe!'); 
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold dark:text-gray-100">Equipe do Projeto</h2>
          <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"><X className="size-4" /></button>
        </div>

        <ul className="space-y-2 mb-6 max-h-60 overflow-y-auto">
          {members.map(m => (
            <li key={m.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-900/50 p-2 rounded-lg group">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 flex items-center justify-center font-bold text-sm">
                  {m.user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium dark:text-gray-200">{m.user.name}</p>
                  <p className="text-xs text-gray-500">{m.user.email}</p>
                  {m.role && <p className="text-[10px] text-gray-400 mt-0.5">{m.role}</p>}
                </div>
              </div>
              <button onClick={() => { if(confirm('Remover membro?')) remove.mutate(m.id) }} className="text-gray-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
          {members.length === 0 && <p className="text-sm text-gray-500 text-center py-4">Nenhum membro adicionado.</p>}
        </ul>

        <form onSubmit={handleAdd} className="border-t border-gray-100 dark:border-gray-700 pt-4 space-y-3">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Adicionar membro (via e-mail)</p>
          <div className="relative">
            <Mail className="absolute left-3 top-2.5 size-4 text-gray-400" />
            <input autoFocus type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="E-mail do usuário no DevLife" className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm dark:bg-gray-900 dark:border-gray-600 dark:text-gray-100" required />
          </div>
          <input value={role} onChange={e => setRole(e.target.value)} placeholder="Cargo (ex: Desenvolvedor Frontend)" className="w-full rounded-lg border px-3 py-2 text-sm dark:bg-gray-900 dark:border-gray-600 dark:text-gray-100" />
          <button type="submit" disabled={create.isPending || !email.trim()} className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            <UserPlus className="size-4" /> Adicionar à Equipe
          </button>
        </form>
      </div>
    </div>
  );
}