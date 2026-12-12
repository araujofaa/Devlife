'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Trash2, Pause, Play, Calendar, Pencil, List, LayoutDashboard, Users, Printer } from 'lucide-react';
import { useProject, useDeleteProject, useUpdateProject } from '@/hooks/useProjects';
import { PhaseStepper } from '@/components/projects/PhaseStepper';
import { PhaseSection } from '@/components/projects/PhaseSection';
import { EditProjectModal } from '@/components/projects/EditProjectModal';
import { ProjectTaskEditModal } from '@/components/projects/ProjectTaskEditModal';
import { ProjectKanban } from '@/components/projects/ProjectKanban';
import { TeamModal } from '@/components/projects/TeamModal';
import { ProjectReport } from '@/components/projects/ProjectReport'; // 🆕
import { PHASE_ORDER } from '@/lib/projectPhases';
import type { ProjectTask } from '@/lib/api/projects';

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  active: { label: 'Ativo', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  paused: { label: 'Pausado', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  completed: { label: 'Concluído', className: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
  cancelled: { label: 'Cancelado', className: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300' },
};

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id;
  const router = useRouter();
  
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list'); 
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null); 

  const { data: project, isLoading, error } = useProject(projectId);
  const deleteProject = useDeleteProject();
  const updateProject = useUpdateProject(projectId ?? '');

  useEffect(() => {
    if (project?.name) document.title = `${project.name} | DevLife`;
  }, [project]);

  if (isLoading) return <p className="p-6 text-sm text-gray-500">Carregando projeto…</p>;
  if (error || !project) return (
    <div className="p-6">
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">Projeto não encontrado.</p>
      <button onClick={() => router.push('/projects')} className="mt-4 text-sm text-blue-600 hover:underline">← Voltar para projetos</button>
    </div>
  );

  const pct = Math.round(project.progress.pct * 100);
  const badge = STATUS_BADGE[project.status] ?? STATUS_BADGE.active;

  const handleDateChange = (field: 'start_date' | 'due_date', value: string) => {
    if (!value) { updateProject.mutate({ [field]: null }); return; }
    const isoDate = new Date(value + 'T12:00:00Z').toISOString();
    updateProject.mutate({ [field]: isoDate });
  };

  const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    return new Date(dateString).toISOString().split('T')[0];
  };

  async function handleDelete() {
    if (!confirm(`Excluir "${project!.name}"? As tarefas do projeto também serão removidas.`)) return;
    await deleteProject.mutateAsync(project!.id);
    router.push('/projects');
  }

  function handleToggleStatus() {
    updateProject.mutate({ status: project!.status === 'paused' ? 'active' : 'paused' });
  }

  const orderedPhases = PHASE_ORDER.map((type) => project.phases.find((p) => p.type === type)).filter(Boolean);

  return (
    <>
      {/* TELA NORMAL - OCULTA NA IMPRESSÃO */}
      <div className="space-y-6 p-6 print:hidden">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <button onClick={() => router.push('/projects')} className="mb-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400">
              <ArrowLeft className="size-3" /> Projetos
            </button>
            
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 group">
                <h1 className="text-2xl font-bold dark:text-gray-100">{project.name}</h1>
                <button onClick={() => setIsEditModalOpen(true)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-md transition-colors opacity-0 group-hover:opacity-100" title="Editar projeto">
                  <Pencil className="size-4" />
                </button>
                <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>{badge.label}</span>
                
                {project.category && (
                  <span className="rounded px-2 py-0.5 text-[11px] font-medium text-white shadow-sm" style={{ backgroundColor: project.category.color }}>
                    {project.category.name}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                <label className="flex items-center gap-1 cursor-pointer hover:text-gray-700 dark:hover:text-gray-200">
                  <Calendar className="size-3.5" /> Início:
                  <input type="date" value={formatDateForInput(project.start_date)} onChange={(e) => handleDateChange('start_date', e.target.value)} className="bg-transparent border-b border-gray-300 dark:border-gray-600 outline-none px-1 py-0.5 cursor-pointer focus:border-blue-500" />
                </label>
                <label className="flex items-center gap-1 cursor-pointer hover:text-gray-700 dark:hover:text-gray-200">
                  <Calendar className="size-3.5" /> Prazo final:
                  <input type="date" value={formatDateForInput(project.due_date)} onChange={(e) => handleDateChange('due_date', e.target.value)} className="bg-transparent border-b border-gray-300 dark:border-gray-600 outline-none px-1 py-0.5 cursor-pointer focus:border-blue-500" />
                </label>
              </div>
            </div>

            {project.description && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{project.description}</p>}

            <div className="mt-4 flex items-center gap-2">
              <div className="h-1.5 w-full max-w-sm overflow-hidden rounded bg-gray-100 dark:bg-gray-700">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">{pct}% concluído</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700" title="Gerar Relatório PDF">
              <Printer className="size-3.5" /> Relatório
            </button>

            <button onClick={() => setIsTeamModalOpen(true)} className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700">
              <Users className="size-3.5" /> Equipe ({project.members.length})
            </button>

            <div className="flex bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg border border-gray-200 dark:border-gray-700 mr-2">
              <button onClick={() => setViewMode('list')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewMode === 'list' ? 'bg-white dark:bg-gray-700 text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}><List className="size-4" /> Lista</button>
              <button onClick={() => setViewMode('kanban')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewMode === 'kanban' ? 'bg-white dark:bg-gray-700 text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}><LayoutDashboard className="size-4" /> Kanban</button>
            </div>

            <button onClick={handleToggleStatus} disabled={updateProject.isPending || project.status === 'completed'} className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700">
              {project.status === 'paused' ? <><Play className="size-3.5" /> Retomar</> : <><Pause className="size-3.5" /> Pausar</>}
            </button>
            <button onClick={handleDelete} disabled={deleteProject.isPending} className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">
              <Trash2 className="size-3.5" /> Excluir
            </button>
          </div>
        </header>

        <PhaseStepper phases={project.phases} />

        {viewMode === 'list' ? (
          <div className="space-y-4">
            {orderedPhases.map((phase) => (
              <PhaseSection 
                key={phase!.id} 
                projectId={project.id} 
                phase={phase!} 
                projectStartDate={project.start_date} 
                projectDueDate={project.due_date} 
                milestones={project.milestones} 
                risks={project.risks} 
                members={project.members} 
              />
            ))}
          </div>
        ) : (
          <ProjectKanban project={project} onEditTask={(task) => setEditingTask(task)} />
        )}

        {project.progress.pct === 1 && (
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200">🎉 Projeto concluído! Que tal registrar as lições aprendidas?</div>
        )}

        <EditProjectModal open={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} project={project} />
        <TeamModal open={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} projectId={project.id} members={project.members} />
        
        <ProjectTaskEditModal 
          open={!!editingTask} 
          onClose={() => setEditingTask(null)} 
          projectId={project.id} 
          task={editingTask}
          phaseStartDate={null} 
          phaseDueDate={null}
          members={project.members} 
        />
      </div>

      {/* TELA DE IMPRESSÃO - OCULTA NA TELA, VISÍVEL NO PDF */}
      <ProjectReport project={project} />
    </>
  );
}