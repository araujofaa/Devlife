'use client';

import { useState } from 'react';
import { ChevronDown, CheckCheck, Plus, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { ProjectPhase, Milestone, Risk, ProjectTask, ProjectMember } from '@/lib/api/projects';
import { PHASE_LABEL, PHASE_HINT, isParallelPhase, type PhaseType } from '@/lib/projectPhases';
import { ProjectTaskRow } from './ProjectTaskRow';
import { ProjectTaskEditModal } from './ProjectTaskEditModal';
import { MilestoneSection } from './MilestoneSection';
import { RiskSection } from './RiskSection';
import { useCompletePhase, useUpdatePhase, useCreatePhaseTask, useReorderProjectTasks } from '@/hooks/useProjects';

type Props = { 
  projectId: string; 
  phase: ProjectPhase; 
  projectStartDate: string | null;
  projectDueDate: string | null;
  milestones?: Milestone[];
  risks?: Risk[];
  members: ProjectMember[]; // 🆕 Obrigatório
};

export function PhaseSection({ projectId, phase, projectStartDate, projectDueDate, milestones = [], risks = [], members }: Props) {
  const [open, setOpen] = useState(true); 
  const completePhase = useCompletePhase(projectId);
  const updatePhase = useUpdatePhase(projectId);
  const createTask = useCreatePhaseTask(projectId);
  const reorderTasks = useReorderProjectTasks(projectId);

  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const type = phase.type as PhaseType;
  const parallel = isParallelPhase(phase.type);
  const { done, total, pct } = phase.progress;
  const pctRounded = Math.round(pct * 100);
  
  const isActuallyCompleted = phase.status === 'completed' && done === total && total > 0;
  const isInProgress = phase.status === 'in_progress' || (done > 0 && !isActuallyCompleted);
  const canComplete = !isActuallyCompleted && total > 0 && done === total;

  const handleDateChange = (field: 'started_at' | 'completed_at', value: string) => {
    if (!value) { updatePhase.mutate({ phaseType: phase.type, payload: { [field]: null } }); return; }
    const minDateStr = formatDateForInput(projectStartDate);
    const maxDateStr = formatDateForInput(projectDueDate);
    if (minDateStr && value < minDateStr) { toast.error(`A data não pode ser anterior a ${new Date(minDateStr).toLocaleDateString('pt-BR')} (Início do projeto).`); return; }
    if (maxDateStr && value > maxDateStr) { toast.error(`A data não pode ser posterior a ${new Date(maxDateStr).toLocaleDateString('pt-BR')} (Prazo do projeto).`); return; }
    const isoDate = new Date(value + 'T12:00:00Z').toISOString();
    updatePhase.mutate({ phaseType: phase.type, payload: { [field]: isoDate } });
  };

  const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toISOString().split('T')[0];
  };

  const handleAddTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskTitle.trim()) return;
    createTask.mutate({ phaseType: phase.type, payload: { title: newTaskTitle.trim() } }, { onSuccess: () => { setNewTaskTitle(''); setIsAddingTask(false); } });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = phase.tasks.findIndex(t => t.id === active.id);
    const newIndex = phase.tasks.findIndex(t => t.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newTasks = arrayMove(phase.tasks, oldIndex, newIndex);
    const orderedIds = newTasks.map(t => t.id);

    reorderTasks.mutate(orderedIds, {
      onError: () => toast.error('Erro ao salvar a nova ordem.')
    });
  };

  const minDate = formatDateForInput(projectStartDate);
  const maxDate = formatDateForInput(projectDueDate);

  return (
    <section className={`rounded-xl border bg-white dark:border-gray-700 dark:bg-gray-800 ${parallel ? 'border-sky-200 bg-sky-50/40 dark:bg-sky-900/10' : ''}`}>
      <header className="flex cursor-pointer items-center gap-3 px-4 py-3" onClick={() => setOpen((v) => !v)}>
        <ChevronDown className={`size-4 text-gray-400 transition-transform ${!open ? '-rotate-90' : ''}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold dark:text-gray-100">{PHASE_LABEL[type] ?? phase.type}</h2>
            {parallel && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">paralelo</span>}
            {isInProgress && (
              <span className="flex items-center gap-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                <Clock className="size-3" /> Em andamento
              </span>
            )}
            {isActuallyCompleted && (
              <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCheck className="size-3.5" />
                {phase.completed_at ? `Concluído em ${new Date(phase.completed_at).toLocaleDateString('pt-BR')}` : 'Concluído'}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">{PHASE_HINT[type]}</p>
        </div>
        <span className="text-xs text-gray-500 dark:text-gray-400">{done}/{total}</span>
        <div className="w-24 overflow-hidden rounded bg-gray-100 dark:bg-gray-700">
          <div className="h-1.5 bg-emerald-500" style={{ width: `${pctRounded}%` }} />
        </div>
      </header>

      {open && (
        <>
          <div className="px-11 pb-2 flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700/50" onClick={(e) => e.stopPropagation()}>
            <label className="flex items-center gap-1">
              Início:
              <input type="date" value={formatDateForInput(phase.started_at)} min={minDate} max={maxDate} onChange={(e) => handleDateChange('started_at', e.target.value)} className="bg-transparent border-b border-gray-300 dark:border-gray-600 outline-none px-1 py-0.5 cursor-pointer focus:border-blue-500" />
            </label>
            <label className="flex items-center gap-1">
              Conclusão:
              <input type="date" value={formatDateForInput(phase.completed_at)} min={formatDateForInput(phase.started_at) || minDate} max={maxDate} onChange={(e) => handleDateChange('completed_at', e.target.value)} className="bg-transparent border-b border-gray-300 dark:border-gray-600 outline-none px-1 py-0.5 cursor-pointer focus:border-blue-500" />
            </label>
          </div>

          <div className="px-2 pt-2 pb-1">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={phase.tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                <ul className="space-y-0.5">
                  {phase.tasks.length === 0 && <li className="px-3 py-2 text-xs text-gray-400">Sem tarefas nesta fase.</li>}
                  {phase.tasks.slice().sort((a, b) => a.order - b.order).map((task) => (
                    <ProjectTaskRow 
                      key={task.id} 
                      projectId={projectId} 
                      task={task} 
                      phaseStartDate={phase.started_at} 
                      phaseDueDate={phase.completed_at} 
                      onEditClick={(t) => setEditingTask(t)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          </div>

          <div className="px-2 pb-2">
            {isAddingTask ? (
              <form onSubmit={handleAddTask} className="flex items-center gap-2 px-3 py-1">
                <Plus className="size-4 text-gray-400" />
                <input autoFocus type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setIsAddingTask(false)} placeholder="Título da nova tarefa..." className="flex-1 bg-transparent border-b border-blue-500 outline-none text-sm dark:text-gray-100 placeholder-gray-400" />
                <button type="button" onClick={() => setIsAddingTask(false)} className="text-xs text-gray-500 hover:text-gray-700">Cancelar</button>
                <button type="submit" disabled={createTask.isPending || !newTaskTitle.trim()} className="text-xs bg-blue-600 text-white px-2 py-1 rounded disabled:opacity-50">{createTask.isPending ? 'Salvando...' : 'Salvar'}</button>
              </form>
            ) : (
              <button onClick={() => setIsAddingTask(true)} className="flex items-center gap-1 text-xs text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 px-3 py-2 w-full text-left transition-colors">
                <Plus className="size-3.5" /> Adicionar tarefa
              </button>
            )}
          </div>

          {type === 'PLANEJAMENTO' && (
            <div className="border-t border-gray-100 dark:border-gray-700/50 px-4 py-4 space-y-6 bg-gray-50/30 dark:bg-gray-800/30">
              <MilestoneSection projectId={projectId} milestones={milestones} />
              <RiskSection projectId={projectId} risks={risks} />
            </div>
          )}

          {canComplete && (
            <div className="border-t px-4 py-2 dark:border-gray-700">
              <button onClick={() => completePhase.mutate(phase.type)} disabled={completePhase.isPending} className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
                <CheckCheck className="size-3.5" />
                {completePhase.isPending ? 'Concluindo…' : `Concluir fase ${PHASE_LABEL[type]}`}
              </button>
            </div>
          )}
        </>
      )}

      <ProjectTaskEditModal 
        open={!!editingTask} 
        onClose={() => setEditingTask(null)} 
        projectId={projectId} 
        task={editingTask}
        phaseStartDate={phase.started_at}
        phaseDueDate={phase.completed_at}
        members={members} // 🆕 Passando a lista
      />
    </section>
  );
}