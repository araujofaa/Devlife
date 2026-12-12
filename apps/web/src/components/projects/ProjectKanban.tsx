'use client';

import { useState } from 'react';
import { Calendar, User } from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Project, ProjectTask } from '@/lib/api/projects';
import { PHASE_LABEL } from '@/lib/projectPhases';
import { useUpdateTaskDetails } from '@/hooks/useProjects';
import toast from 'react-hot-toast';

function KanbanCard({ task, phaseType, onEditClick }: { task: ProjectTask, phaseType: string, onEditClick?: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, data: { type: 'Task', task } });
  
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done';

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      onClick={onEditClick}
      className={`bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm border cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow group ${isDragging ? 'ring-2 ring-blue-500 opacity-50' : 'border-gray-200 dark:border-gray-700'}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="font-medium text-sm text-gray-900 dark:text-white line-clamp-2">{task.title}</h4>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
          {PHASE_LABEL[phaseType as keyof typeof PHASE_LABEL] || phaseType}
        </span>
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${task.priority === 'high' ? 'bg-red-100 text-red-700' : task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
          {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Média' : 'Baixa'}
        </span>
      </div>

      {/* 🆕 Responsável (corrigido para acessar .user.name) */}
      {task.assignee && task.assignee.user && (
        <div className="flex items-center gap-1 mb-2 text-[10px] text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/50 p-1 rounded w-fit">
          <User className="size-3 text-blue-500" />
          {task.assignee.user.name}
        </div>
      )}

      <div className="flex items-center justify-between text-xs mt-2 border-t border-gray-100 dark:border-gray-700/50 pt-2">
        <span className={`flex items-center gap-1 ${isOverdue ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
          <Calendar className="size-3" />
          {task.due_date ? new Date(task.due_date).toLocaleDateString('pt-BR') : 'Sem data'}
        </span>
      </div>
    </div>
  );
}

function KanbanColumn({ id, title, tasks, phaseMap, onEditClick }: { id: string, title: string, tasks: ProjectTask[], phaseMap: Record<string, string>, onEditClick: (t: ProjectTask) => void }) {
  const { setNodeRef } = useDroppable({ id, data: { type: 'Column', id } });

  const colors: Record<string, string> = {
    pending: 'bg-amber-400',
    in_progress: 'bg-blue-500',
    done: 'bg-green-500',
  };

  return (
    <div className="flex flex-col bg-gray-50 dark:bg-gray-900/50 rounded-xl p-3 border border-gray-200 dark:border-gray-800 h-[calc(100vh-280px)]">
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="font-semibold text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${colors[id]}`} /> 
          {title}
        </h3>
        <span className="bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-xs font-bold px-2 py-0.5 rounded-full">
          {tasks.length}
        </span>
      </div>
      
      <div ref={setNodeRef} className="flex-1 overflow-y-auto space-y-2.5 min-h-[100px]">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <KanbanCard 
              key={task.id} 
              task={task} 
              phaseType={phaseMap[task.id]} 
              onEditClick={() => onEditClick(task)} 
            />
          ))}
          {tasks.length === 0 && (
            <div className="flex flex-col items-center justify-center h-24 text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
              <p className="text-xs">Nenhuma tarefa</p>
            </div>
          )}
        </SortableContext>
      </div>
    </div>
  );
}

export function ProjectKanban({ project, onEditTask }: { project: Project, onEditTask: (t: ProjectTask) => void }) {
  const [activeTask, setActiveTask] = useState<ProjectTask | null>(null);
  const updateStatus = useUpdateTaskDetails(project.id);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const phaseMap: Record<string, string> = {};
  project.phases.forEach(phase => {
    phase.tasks.forEach(task => {
      phaseMap[task.id] = phase.type;
    });
  });

  const allTasks = project.phases.flatMap(p => p.tasks);
  
  const columns = [
    { id: 'pending', title: 'A Fazer', tasks: allTasks.filter(t => t.status === 'pending') },
    { id: 'in_progress', title: 'Em Progresso', tasks: allTasks.filter(t => t.status === 'in_progress') },
    { id: 'done', title: 'Concluído', tasks: allTasks.filter(t => t.status === 'done') },
  ];

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTask(event.active.data.current?.task || null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;

    const taskId = active.id as string;
    const task = active.data.current?.task as ProjectTask;
    if (!task) return;

    let newStatus = task.status;
    
    if (over.data.current?.type === 'Column') {
      newStatus = over.id as any;
    } else if (over.data.current?.task) {
      newStatus = (over.data.current.task as ProjectTask).status;
    }

    if (task.status !== newStatus) {
      updateStatus.mutate({ taskId, payload: { status: newStatus } }, {
        onSuccess: () => {
          toast.success(`Tarefa movida para ${newStatus === 'pending' ? 'A Fazer' : newStatus === 'in_progress' ? 'Em Progresso' : 'Concluído'}!`);
        }
      });
    }
  };

  return (
    <div className="mt-2">
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map((col) => (
            <KanbanColumn 
              key={col.id} 
              id={col.id} 
              title={col.title} 
              tasks={col.tasks} 
              phaseMap={phaseMap}
              onEditClick={onEditTask} 
            />
          ))}
        </div>
        <DragOverlay>
          {activeTask ? <KanbanCard task={activeTask} phaseType={phaseMap[activeTask.id]} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}