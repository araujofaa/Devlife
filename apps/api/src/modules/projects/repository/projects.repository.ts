import { prisma } from '../../../shared/database/prisma';
import type { CreateProjectInput, UpdateProjectInput } from '../schemas/projects.schemas';
import type { PhaseType, TemplateTask } from '../template/project-template';

type PhaseWithTasksInput = { type: PhaseType; tasks: TemplateTask[]; };
type ProjectFilter = { status?: string; };

export const projectsRepository = {
  async createProjectWithPhasesAndTasks(userId: string, data: CreateProjectInput, phasesWithTasks: PhaseWithTasksInput[]) {
    return prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          user_id: userId, category_id: data.category_id ?? null,
          name: data.name, description: data.description ?? null,
          start_date: data.start_date ?? null, due_date: data.due_date ?? null,
          status: 'active', phases: { create: phasesWithTasks.map(({ type }) => ({ type })) },
        },
        include: { phases: true },
      });

      const phaseByType = new Map(project.phases.map((p) => [p.type, p]));
      for (const { type, tasks } of phasesWithTasks) {
        const phase = phaseByType.get(type)!;
        for (let idx = 0; idx < tasks.length; idx++) {
          const tpl = tasks[idx];
          await tx.task.create({
            data: {
              user_id: userId, project_id: project.id, phase_id: phase.id,
              title: tpl.title, description: tpl.description ?? null,
              priority: tpl.priority ?? 'medium', status: 'pending', order: idx,
              recurrence_type: tpl.recurrence_type ?? null, recurrence_interval: tpl.recurrence_interval ?? 1,
              categories: data.category_id ? { create: [{ category_id: data.category_id }] } : undefined,
            }
          });
        }
      }

      return tx.project.findUniqueOrThrow({
        where: { id: project.id },
        include: { 
          category: true,
          members: { include: { user: true } },
          milestones: { orderBy: { date: 'asc' } },
          risks: { orderBy: { created_at: 'desc' } },
          phases: { include: { tasks: { where: { deleted_at: null }, orderBy: { order: 'asc' }, include: { categories: { include: { category: true } }, assignee: { include: { user: true } } } } } } 
        },
      });
    });
  },

  async findById(userId: string, projectId: string) {
    return prisma.project.findFirst({
      where: { id: projectId, user_id: userId, deleted_at: null },
      include: { 
        category: true,
        members: { include: { user: true } },
        milestones: { orderBy: { date: 'asc' } },
        risks: { orderBy: { created_at: 'desc' } },
        phases: { include: { tasks: { where: { deleted_at: null }, orderBy: { order: 'asc' }, include: { categories: { include: { category: true } }, assignee: { include: { user: true } } } } } } 
      },
    });
  },

  async findManyByUser(userId: string, filter: ProjectFilter = {}) {
    return prisma.project.findMany({
      where: { user_id: userId, deleted_at: null, ...(filter.status ? { status: filter.status } : {}) },
      orderBy: { updated_at: 'desc' },
      include: { category: true, phases: { include: { tasks: { where: { deleted_at: null }, select: { id: true, status: true } } } } },
    });
  },

  async update(projectId: string, data: UpdateProjectInput) {
    return prisma.project.update({
      where: { id: projectId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.category_id !== undefined ? { category_id: data.category_id } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.start_date !== undefined ? { start_date: data.start_date } : {}),
        ...(data.due_date !== undefined ? { due_date: data.due_date } : {}),
      },
    });
  },

  async syncProjectTasksCategory(projectId: string, newCategoryId: string | null) {
    return prisma.$transaction(async (tx) => {
      const tasks = await tx.task.findMany({ where: { project_id: projectId, deleted_at: null }, select: { id: true } });
      const taskIds = tasks.map(t => t.id);
      if (taskIds.length === 0) return;
      await tx.taskCategory.deleteMany({ where: { task_id: { in: taskIds } } });
      if (newCategoryId) {
        await tx.taskCategory.createMany({
          data: taskIds.map(taskId => ({ task_id: taskId, category_id: newCategoryId }))
        });
      }
    });
  },

  async updateStatus(projectId: string, status: string) {
    return prisma.project.update({ where: { id: projectId }, data: { status } });
  },

  async softDelete(projectId: string) {
    return prisma.project.update({ where: { id: projectId }, data: { deleted_at: new Date() } });
  },

  async softDeleteTasks(projectId: string) {
    return prisma.task.updateMany({ where: { project_id: projectId, deleted_at: null }, data: { deleted_at: new Date() } });
  },

  async findPhasesByProject(projectId: string) {
    return prisma.projectPhase.findMany({ where: { project_id: projectId }, orderBy: { type: 'asc' } });
  },

  async findPhaseByType(projectId: string, type: string) {
    return prisma.projectPhase.findUnique({ where: { project_id_type: { project_id: projectId, type } } });
  },

  async updatePhase(phaseId: string, data: { status?: string; started_at?: Date | null; completed_at?: Date | null }) {
    return prisma.projectPhase.update({ where: { id: phaseId }, data });
  },

  async createTask(projectId: string, phaseId: string, userId: string, data: { title: string, priority?: string, due_date?: Date | null, assignee_id?: string | null }, categoryId?: string | null) {
    return prisma.task.create({
      data: {
        user_id: userId, project_id: projectId, phase_id: phaseId,
        title: data.title, priority: data.priority || 'medium',
        due_date: data.due_date || null, assignee_id: data.assignee_id || null,
        status: 'pending', order: 99,
        categories: categoryId ? { create: [{ category_id: categoryId }] } : undefined,
      },
    });
  },

  async updateTaskDetails(taskId: string, data: { title?: string, description?: string | null, priority?: string, due_date?: Date | null, status?: string, assignee_id?: string | null }) {
    return prisma.task.update({
      where: { id: taskId },
      data,
    });
  },

  async reorderTasks(taskIds: string[]) {
    return prisma.$transaction(
      taskIds.map((id, index) =>
        prisma.task.update({
          where: { id },
          data: { order: index },
        })
      )
    );
  },

  async createMilestone(projectId: string, data: { title: string, date: Date }) {
    return prisma.milestone.create({ data: { project_id: projectId, ...data } });
  },
  async updateMilestone(id: string, data: { title?: string, date?: Date, reached?: boolean }) {
    return prisma.milestone.update({ where: { id }, data });
  },
  async deleteMilestone(id: string) {
    return prisma.milestone.delete({ where: { id } });
  },

  async createRisk(projectId: string, data: { description: string, impact?: string, mitigation?: string | null }) {
    return prisma.risk.create({ data: { project_id: projectId, ...data } });
  },
  async updateRisk(id: string, data: { description?: string, impact?: string, mitigation?: string | null, status?: string }) {
    return prisma.risk.update({ where: { id }, data });
  },
  async deleteRisk(id: string) {
    return prisma.risk.delete({ where: { id } });
  },

  // 🆕 Cria o membro usando o ID do Usuário
  async createMember(projectId: string, userId: string, role?: string | null) {
    return prisma.projectMember.create({ data: { project_id: projectId, user_id: userId, role } });
  },
  
  async deleteMember(memberId: string) {
    return prisma.projectMember.delete({ where: { id: memberId } });
  },
};