import { tasksRepository } from '../repository/tasks.repository';
import { TaskCreateInput, TaskUpdateInput } from '../schemas/tasks.schemas';
import { createNextOccurrence } from './recurrence.service';
import { prisma } from '../../../shared/database/prisma';

export const tasksService = {
  async create(userId: string, data: TaskCreateInput) {
    const { start_date, due_date, recurrence_end_date, categoryIds, ...rest } = data;

    if (start_date && due_date) {
      if (new Date(due_date) < new Date(start_date)) {
        throw new Error('A data de vencimento não pode ser anterior à data de início.');
      }
    }

    return tasksRepository.create({
      ...rest,
      user: { connect: { id: userId } },
      ...(start_date && { start_date: new Date(start_date) }),
      ...(due_date && { due_date: new Date(due_date) }),
      ...(recurrence_end_date && { recurrence_end_date: new Date(recurrence_end_date) }),
      recurrence_interval: rest.recurrence_interval || 1,
    });
  },

  async list(userId: string, filters: any) {
    return tasksRepository.findAll(userId, {
      search: filters.search,
      priority: filters.priority,
      status: filters.status,
      categoryId: filters.categoryId,
      due_date_from: filters.due_date_from ? new Date(filters.due_date_from) : undefined,
      due_date_to: filters.due_date_to ? new Date(filters.due_date_to) : undefined,
      page: filters.page || 1,
      limit: filters.limit || 50,
      include_assigned: filters.include_assigned,
    });
  },

  async getById(userId: string, id: string) {
    const task = await tasksRepository.findById(id, userId);
    if (!task) throw new Error('Tarefa não encontrada');
    return task;
  },

  async update(userId: string, id: string, data: TaskUpdateInput) {
    const task = await tasksRepository.findById(id, userId);
    if (!task) throw new Error('Tarefa não encontrada');

    // 🆕 Proteções: Se não for o dono, não pode mudar categoria nem assignee
    const isOwner = task.user_id === userId;
    
    if (!isOwner) {
      if (data.categoryIds !== undefined) {
        throw new Error('Apenas o criador do projeto pode alterar a Área de Atuação.');
      }
      if (data.assignee_id !== undefined && data.assignee_id !== task.assignee_id) {
        throw new Error('Apenas o criador do projeto pode alterar o responsável pela tarefa.');
      }
    }

    if (data.due_date !== undefined && task.project_id && task.phase_id) {
      const projectPhase = await prisma.projectPhase.findUnique({
        where: { id: task.phase_id },
        include: { project: true }
      });

      if (projectPhase && data.due_date) {
        const newDueDate = new Date(data.due_date);
        if (projectPhase.started_at && newDueDate < projectPhase.started_at) {
          throw new Error(`A data não pode ser anterior ao início da fase.`);
        }
        if (projectPhase.completed_at && newDueDate > projectPhase.completed_at) {
          throw new Error(`A data não pode ser posterior ao fim da fase.`);
        }
        if (projectPhase.project.start_date && newDueDate < projectPhase.project.start_date) {
           throw new Error(`A data não pode ser anterior ao início do projeto.`);
        }
        if (projectPhase.project.due_date && newDueDate > projectPhase.project.due_date) {
           throw new Error(`A data não pode ser posterior ao prazo final do projeto.`);
        }
      }
    }

    if (data.start_date !== undefined) {
      const newStartDateStr = data.start_date;
      const oldStartDateStr = task.start_date ? task.start_date.toISOString() : null;

      if (newStartDateStr && newStartDateStr !== oldStartDateStr) {
        const newStartDate = new Date(newStartDateStr);
        const now = new Date();
        if (newStartDate.getTime() < now.getTime() - 60000) {
          throw new Error('A data de início não pode ser menor que a data e hora atual.');
        }
      }
    }

    const finalStartDate = data.start_date !== undefined ? data.start_date : task.start_date;
    const finalDueDate = data.due_date !== undefined ? data.due_date : task.due_date;

    if (finalStartDate && finalDueDate) {
      if (new Date(finalDueDate) < new Date(finalStartDate)) {
        throw new Error('A data de vencimento não pode ser anterior à data de início.');
      }
    }

    const updateData: any = { ...data };
    
    if (data.start_date !== undefined) updateData.start_date = data.start_date ? new Date(data.start_date) : null;
    if (data.due_date !== undefined) {
      updateData.due_date = data.due_date ? new Date(data.due_date) : null;
      updateData.reminder_sent = false; 
    }
    if (data.recurrence_end_date !== undefined) updateData.recurrence_end_date = data.recurrence_end_date ? new Date(data.recurrence_end_date) : null;
    if ((data.status === 'pending' || data.status === 'in_progress') && task.status === 'done') updateData.reminder_sent = false;

    // Remove assignee_id se não for o dono (redundância de segurança)
    if (!isOwner) {
      delete updateData.assignee_id;
    }

    const isBeingCompleted = data.status === 'done' && task.status !== 'done';
    const wasRecurring = task.recurrence_type && task.due_date;

    const updatedTask = await tasksRepository.update(id, userId, updateData);

    if (isBeingCompleted && wasRecurring) {
      try {
        await createNextOccurrence(updatedTask);
      } catch (error) {
        console.error('[Recorrência] Erro ao criar próxima ocorrência:', error);
      }
    }

    return updatedTask;
  },

  async delete(userId: string, id: string) {
    const task = await tasksRepository.findById(id, userId);
    if (!task) throw new Error('Tarefa não encontrada');
    return tasksRepository.delete(id, userId);
  },
};