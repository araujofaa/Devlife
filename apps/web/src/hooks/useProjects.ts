'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { projectsApi, type CreateProjectPayload, type ProjectStatus, type CreateTaskPayload, type UpdateTaskPayload, type Project } from '@/lib/api/projects';

export const projectKeys = {
  all: ['projects'] as const,
  list: (status?: ProjectStatus) => [...projectKeys.all, 'list', status ?? 'all'] as const,
  detail: (id: string) => [...projectKeys.all, 'detail', id] as const,
};

export function useProjects(status?: ProjectStatus) {
  return useQuery({ queryKey: projectKeys.list(status), queryFn: () => projectsApi.list(status) });
}

export function useProject(id: string | undefined) {
  return useQuery({ queryKey: projectKeys.detail(id ?? ''), queryFn: () => projectsApi.get(id!), enabled: !!id });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProjectPayload) => projectsApi.create(payload),
    onSuccess: (project) => {
      qc.invalidateQueries({ queryKey: projectKeys.all });
      qc.setQueryData(projectKeys.detail(project.id), project);
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar projeto'),
  });
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<CreateProjectPayload> & { status?: ProjectStatus }) => projectsApi.update(id, payload),
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(id), project);
      qc.invalidateQueries({ queryKey: projectKeys.all });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar projeto'),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKeys.all }),
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir projeto'),
  });
}

export function useCompletePhase(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phaseType: string) => projectsApi.completePhase(projectId, phaseType),
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(projectId), project);
      qc.invalidateQueries({ queryKey: projectKeys.all });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao concluir fase'),
  });
}

export function useUpdatePhase(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ phaseType, payload }: { phaseType: string, payload: { started_at?: string | null, completed_at?: string | null } }) => 
      projectsApi.updatePhase(projectId, phaseType, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar fase'),
  });
}

export function useToggleProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, done }: { taskId: string; done: boolean }) => projectsApi.toggleTask(taskId, done),
    onMutate: async ({ taskId, done }) => {
      await qc.cancelQueries({ queryKey: projectKeys.detail(projectId) });
      const previous = qc.getQueryData<any>(projectKeys.detail(projectId));
      if (previous) {
        const next = structuredClone(previous);
        for (const phase of next.phases) {
          const t = phase.tasks.find((x: any) => x.id === taskId);
          if (t) { t.status = done ? 'done' : 'pending'; break; }
        }
        qc.setQueryData(projectKeys.detail(projectId), next);
      }
      return { previous };
    },
    onError: (err: any, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(projectKeys.detail(projectId), ctx.previous);
      toast.error(err.message || 'Erro ao alterar status da tarefa');
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, payload }: { taskId: string, payload: UpdateTaskPayload }) => 
      projectsApi.updateTask(taskId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar tarefa'),
  });
}

export function useCreatePhaseTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ phaseType, payload }: { phaseType: string, payload: CreateTaskPayload }) => 
      projectsApi.createTask(projectId, phaseType, payload),
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(projectId), project);
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao criar tarefa'),
  });
}

export function useDeleteProjectTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => projectsApi.deleteTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir tarefa'),
  });
}

export function useUpdateTaskDetails(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, payload }: { taskId: string, payload: UpdateTaskPayload }) => 
      projectsApi.updateTaskDetails(projectId, taskId, payload),
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(projectId), project);
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar tarefa'),
  });
}

export function useReorderProjectTasks(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) => projectsApi.reorderTasks(projectId, orderedIds),
    onMutate: async (orderedIds) => {
      await qc.cancelQueries({ queryKey: projectKeys.detail(projectId) });
      const previous = qc.getQueryData<Project>(projectKeys.detail(projectId));
      
      if (previous) {
        const next = structuredClone(previous);
        for (const phase of next.phases) {
          const tasksInPhase = orderedIds.map(id => phase.tasks.find(t => t.id === id)).filter(Boolean) as any[];
          if (tasksInPhase.length > 0) {
            phase.tasks = tasksInPhase;
            break;
          }
        }
        qc.setQueryData(projectKeys.detail(projectId), next);
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(projectKeys.detail(projectId), ctx.previous);
      toast.error('Erro ao reordenar tarefas');
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
    },
  });
}

export function useCreateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { title: string, date: string }) => projectsApi.createMilestone(projectId, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao criar marco'),
  });
}
export function useUpdateMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ milestoneId, payload }: { milestoneId: string, payload: { title?: string, date?: string, reached?: boolean } }) => 
      projectsApi.updateMilestone(projectId, milestoneId, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar marco'),
  });
}
export function useDeleteMilestone(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (milestoneId: string) => projectsApi.deleteMilestone(projectId, milestoneId),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir marco'),
  });
}

export function useCreateRisk(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { description: string, impact: string, mitigation?: string | null }) => projectsApi.createRisk(projectId, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao criar risco'),
  });
}
export function useUpdateRisk(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ riskId, payload }: { riskId: string, payload: { description?: string, impact?: string, mitigation?: string | null, status?: string } }) => 
      projectsApi.updateRisk(projectId, riskId, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar risco'),
  });
}
export function useDeleteRisk(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (riskId: string) => projectsApi.deleteRisk(projectId, riskId),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao excluir risco'),
  });
}

// 🆕 Hooks de Membros
export function useCreateMember(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { name: string, role?: string | null }) => projectsApi.createMember(projectId, payload),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao adicionar membro'),
  });
}

export function useDeleteMember(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => projectsApi.deleteMember(projectId, memberId),
    onSuccess: (project) => qc.setQueryData(projectKeys.detail(projectId), project),
    onError: (error: any) => toast.error(error.message || 'Erro ao remover membro'),
  });
}