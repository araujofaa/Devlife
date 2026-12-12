import { prisma } from '../../../shared/database/prisma';
import { projectsRepository } from '../repository/projects.repository';
import { PHASE_ORDER, PHASE_TEMPLATES, SEQUENTIAL_PHASES, type PhaseType } from '../template/project-template';
import type { CreateProjectInput, UpdateProjectInput, ListProjectsQuery } from '../schemas/projects.schemas';

type PhaseProgress = { done: number; total: number; pct: number };
type PhaseWithTasks = { id: string; type: string; status: string; tasks: { id: string; status: string }[] };

function computePhaseProgress(tasks: { status: string }[]): PhaseProgress {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  return { done, total, pct: total === 0 ? 0 : done / total };
}

function computeProjectProgress(phases: PhaseWithTasks[]): { pct: number; byPhase: Record<string, PhaseProgress> } {
  const byType = new Map(phases.map((p) => [p.type, p]));
  const byPhase: Record<string, PhaseProgress> = {};
  for (const type of PHASE_ORDER) {
    const phase = byType.get(type);
    byPhase[type] = phase ? computePhaseProgress(phase.tasks) : { done: 0, total: 0, pct: 0 };
  }
  const sequentialPct = SEQUENTIAL_PHASES.reduce((sum, type) => sum + byPhase[type].pct, 0) / SEQUENTIAL_PHASES.length;
  return { pct: sequentialPct, byPhase };
}

export const projectsService = {
  async create(userId: string, input: CreateProjectInput) {
    const phasesWithTasks = PHASE_ORDER.map((type) => ({ type, tasks: PHASE_TEMPLATES[type] }));
    const project = await projectsRepository.createProjectWithPhasesAndTasks(userId, input, phasesWithTasks);
    return this.hydrate(project);
  },

  async list(userId: string, filter: ListProjectsQuery = {}) {
    const projects = await projectsRepository.findManyByUser(userId, filter);
    return projects.map((p) => this.hydrate(p));
  },

  async getById(userId: string, projectId: string) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    return this.hydrate(project);
  },

  async update(userId: string, projectId: string, input: UpdateProjectInput) {
    const exists = await projectsRepository.findById(userId, projectId);
    if (!exists) return null;
    const categoryChanged = input.category_id !== undefined && input.category_id !== exists.category_id;
    await projectsRepository.update(projectId, input);
    if (categoryChanged) await projectsRepository.syncProjectTasksCategory(projectId, input.category_id || null);
    const updated = await projectsRepository.findById(userId, projectId);
    return this.hydrate(updated as any);
  },

  async delete(userId: string, projectId: string) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    await projectsRepository.softDelete(projectId);
    await projectsRepository.softDeleteTasks(projectId);
    return { success: true, id: projectId };
  },

  async completePhase(userId: string, projectId: string, phaseType: PhaseType) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    const phase = project.phases.find((p) => p.type === phaseType);
    if (!phase) return null;
    const hasPendingTasks = phase.tasks.some(t => t.status !== 'done');
    if (hasPendingTasks) throw new Error('Todas as tarefas devem estar concluídas para fechar a fase.');
    if (phase.status === 'completed') return this.getById(userId, projectId);

    await projectsRepository.updatePhase(phase.id, { status: 'completed', completed_at: new Date() });
    const updatedPhases = await projectsRepository.findPhasesByProject(projectId);
    const allSequentialDone = SEQUENTIAL_PHASES.every((type) => {
      const p = updatedPhases.find((x) => x.type === type);
      return p?.status === 'completed';
    });

    if (allSequentialDone) await projectsRepository.updateStatus(projectId, 'completed');
    return this.getById(userId, projectId);
  },

  async updatePhase(userId: string, projectId: string, phaseType: string, data: { started_at?: Date | null, completed_at?: Date | null }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    const phase = project.phases.find(p => p.type === phaseType);
    if (!phase) return null;
    await projectsRepository.updatePhase(phase.id, data);
    return this.getById(userId, projectId);
  },

  async createTask(userId: string, projectId: string, phaseType: string, data: { title: string, priority?: string, due_date?: Date | null, assignee_id?: string | null }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    const phase = project.phases.find(p => p.type === phaseType);
    if (!phase) return null;

    if (data.due_date) {
      const newDueDate = new Date(data.due_date);
      if (phase.started_at && newDueDate < phase.started_at) throw new Error(`A data não pode ser anterior ao início da fase.`);
      if (phase.completed_at && newDueDate > phase.completed_at) throw new Error(`A data não pode ser posterior ao fim da fase.`);
      if (project.due_date && newDueDate > project.due_date) throw new Error(`A data não pode ser posterior ao prazo final do projeto.`);
    }

    await projectsRepository.createTask(projectId, phase.id, userId, data, project.category_id);
    return this.getById(userId, projectId);
  },

  async updateTaskDetails(userId: string, projectId: string, taskId: string, data: { title?: string, description?: string | null, priority?: string, due_date?: Date | null, status?: string, assignee_id?: string | null }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    const phase = project.phases.find(p => p.tasks.some(t => t.id === taskId));
    if (!phase) return null;

    if (data.due_date) {
      const newDueDate = new Date(data.due_date);
      if (phase.started_at && newDueDate < phase.started_at) throw new Error('Data anterior ao início da fase.');
      if (phase.completed_at && newDueDate > phase.completed_at) throw new Error('Data posterior ao fim da fase.');
      if (project.due_date && newDueDate > project.due_date) throw new Error('Data posterior ao prazo final do projeto.');
    }

    await projectsRepository.updateTaskDetails(taskId, data);
    return this.getById(userId, projectId);
  },

  async reorderTasks(userId: string, projectId: string, orderedIds: string[]) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) return null;
    const allTaskIds = project.phases.flatMap(p => p.tasks.map(t => t.id));
    const isValid = orderedIds.every(id => allTaskIds.includes(id));
    if (!isValid) throw new Error('Uma ou mais tarefas não pertencem a este projeto.');
    await projectsRepository.reorderTasks(orderedIds);
    return this.getById(userId, projectId);
  },

  async createMilestone(userId: string, projectId: string, data: { title: string, date: Date }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) throw new Error('Projeto não encontrado');
    await projectsRepository.createMilestone(projectId, data);
    return this.getById(userId, projectId);
  },
  async updateMilestone(userId: string, projectId: string, milestoneId: string, data: { title?: string, date?: Date, reached?: boolean }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project || !project.milestones.find(m => m.id === milestoneId)) throw new Error('Marco não encontrado');
    await projectsRepository.updateMilestone(milestoneId, data);
    return this.getById(userId, projectId);
  },
  async deleteMilestone(userId: string, projectId: string, milestoneId: string) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project || !project.milestones.find(m => m.id === milestoneId)) throw new Error('Marco não encontrado');
    await projectsRepository.deleteMilestone(milestoneId);
    return this.getById(userId, projectId);
  },

  async createRisk(userId: string, projectId: string, data: { description: string, impact?: string, mitigation?: string | null }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) throw new Error('Projeto não encontrado');
    await projectsRepository.createRisk(projectId, data);
    return this.getById(userId, projectId);
  },
  async updateRisk(userId: string, projectId: string, riskId: string, data: { description?: string, impact?: string, mitigation?: string | null, status?: string }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project || !project.risks.find(r => r.id === riskId)) throw new Error('Risco não encontrado');
    await projectsRepository.updateRisk(riskId, data);
    return this.getById(userId, projectId);
  },
  async deleteRisk(userId: string, projectId: string, riskId: string) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project || !project.risks.find(r => r.id === riskId)) throw new Error('Risco não encontrado');
    await projectsRepository.deleteRisk(riskId);
    return this.getById(userId, projectId);
  },

  // 🆕 Adiciona o membro vinculado ao e-mail do usuário
  async createMember(userId: string, projectId: string, data: { email: string, role?: string | null }) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project) throw new Error('Projeto não encontrado');

    const userToAdd = await prisma.user.findUnique({ where: { email: data.email } });
    if (!userToAdd) throw new Error('Usuário não encontrado no DevLife. Verifique o e-mail.');
    
    if (project.members.some(m => m.user_id === userToAdd.id)) {
      throw new Error('Este usuário já faz parte da equipe.');
    }

    await projectsRepository.createMember(projectId, userToAdd.id, data.role);
    return this.getById(userId, projectId);
  },

  async deleteMember(userId: string, projectId: string, memberId: string) {
    const project = await projectsRepository.findById(userId, projectId);
    if (!project || !project.members.find(m => m.id === memberId)) throw new Error('Membro não encontrado');
    await projectsRepository.deleteMember(memberId);
    return this.getById(userId, projectId);
  },

  hydrate(project: any) {
    const progress = computeProjectProgress(project.phases ?? []);
    const phases = (project.phases ?? []).map((phase: any) => {
      const phaseProgress = computePhaseProgress(phase.tasks ?? []);
      let status: string = phase.status;
      if (status !== 'completed' && phaseProgress.done > 0) status = 'in_progress';
      return { ...phase, status, progress: phaseProgress };
    });
    return { ...project, phases, progress };
  },
};