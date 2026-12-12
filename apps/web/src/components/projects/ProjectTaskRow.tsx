'use client';

import { Repeat, Calendar, Trash2, GripVertical, Pencil, User } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ProjectTask } from '@/lib/api/projects';
import { useToggleProjectTask, useDeleteProjectTask } from '@/hooks/useProjects';

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-gray-300',
  medium: 'bg-amber-400',
  high: 'bg-red-500',
};

type Props = {
  projectId: string;
  task: ProjectTask;
  phaseStartDate: string | null;
  phaseDueDate: string | null;
  onEditClick: (task: ProjectTask) => void;
};

export function ProjectTaskRow({ projectId, task, onEditClick }: Props) {
  const toggle = useToggleProjectTask(projectId);
  const deleteTask = useDeleteProjectTask(projectId);
  
  const done = task.status === 'done';
  
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  const handleDelete = () => {
    if (confirm('Tem certeza que deseja excluir esta tarefa?')) {
      deleteTask.mutate(task.id);
    }
  };

  return (
    <li 
      ref={setNodeRef} 
      style={style} 
      className={`flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-gray-50 dark:hover:bg-gray-700/40 group border border-transparent transition-colors ${isDragging ? 'bg-white shadow-lg border-blue-200 dark:bg-gray-800' : ''}`}
    >
      <button 
        {...attributes} 
        {...listeners} 
        className="cursor-grab active:cursor-grabbing p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 touch-none"
      >
        <GripVertical className="size-4" />
      </button>

      <input
        type="checkbox"
        checked={done}
        disabled={toggle.isPending || deleteTask.isPending}
        onChange={() => toggle.mutate({ taskId: task.id, done: !done })}
        className="size-4 accent-emerald-600 cursor-pointer shrink-0 ml-1"
        aria-label={`Concluir: ${task.title}`}
      />
      
      <div className="flex-1 min-w-0 flex flex-col">
        <span
          onClick={() => onEditClick(task)}
          className={`text-sm cursor-pointer truncate ${
            done ? 'line-through text-gray-400 dark:text-gray-500' : 'dark:text-gray-100'
          }`}
        >
          {task.title}
        </span>
        {task.description && (
          <span className="text-[11px] text-gray-500 truncate">{task.description}</span>
        )}
      </div>

      {/* 🆕 Responsável (corrigido para acessar .user.name) */}
      {task.assignee && task.assignee.user && (
        <div 
          className="flex items-center gap-1 text-[10px] bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full text-gray-600 dark:text-gray-300 shrink-0" 
          title={`${task.assignee.user.name} (${task.assignee.role || 'Sem cargo'})`}
        >
          <User className="size-3" />
          {task.assignee.user.name.split(' ')[0]}
        </div>
      )}

      {task.priority !== 'medium' && (
        <span 
          className={`size-2 rounded-full shrink-0 ${PRIORITY_DOT[task.priority]}`} 
          title={`Prioridade: ${task.priority}`} 
        />
      )}

      {task.recurrence_type && (
        <span className="flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 shrink-0">
          <Repeat className="size-3" />
          {task.recurrence_type === 'weekly' ? 'semanal' : task.recurrence_type}
        </span>
      )}

      <button 
        onClick={() => onEditClick(task)}
        className={`flex items-center gap-1 text-xs shrink-0 px-2 py-1 rounded transition-colors ${
          task.due_date ? 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700' : 'text-gray-400 hover:text-blue-500'
        }`}
      >
        <Calendar className="size-3" />
        {task.due_date ? new Date(task.due_date).toLocaleDateString('pt-BR') : 'Sem data'}
      </button>

      <button
        onClick={() => onEditClick(task)}
        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded transition-colors opacity-0 group-hover:opacity-100"
        title="Editar detalhes"
      >
        <Pencil className="size-3.5" />
      </button>

      <button
        onClick={handleDelete}
        disabled={deleteTask.isPending}
        className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50 shrink-0"
        title="Excluir tarefa"
      >
        <Trash2 className="size-3.5" />
      </button>
    </li>
  );
}