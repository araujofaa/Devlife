import { templatesRepository } from '../repository/templates.repository';
import { tasksRepository } from '../../tasks/repository/tasks.repository';
import { prisma } from '../../../shared/database/prisma';

export const templatesService = {
  async create(userId: string, data: any) {
    return templatesRepository.create(userId, data.categoryId, data.name, data.description, data.items);
  },

  async list(userId: string) {
    return templatesRepository.findAllByUser(userId);
  },

  async delete(userId: string, id: string) {
    return templatesRepository.delete(id, userId);
  },

  async update(userId: string, id: string, data: any) {
    // Para simplificar, deleta os itens antigos (e suas subtarefas em cascata) e cria os novos
    return prisma.checklistTemplate.update({
      where: { id, user_id: userId },
      data: {
        name: data.name,
        description: data.description,
        items: {
          deleteMany: {},
          create: data.items.map((item: any, index: number) => ({
            title: item.title,
            description: item.description || null,
            priority: item.priority || 'medium',
            order: index,
            // 🆕 Recria as subtarefas atualizadas
            subtasks: {
              create: (item.subtasks || []).map((sub: any, subIndex: number) => ({
                title: sub.title,
                order: subIndex,
              })),
            },
          })),
        },
      },
      include: { items: { include: { subtasks: true } } },
    });
  },

  async applyTemplate(userId: string, templateId: string, dueDate?: string) {
    const template = await templatesRepository.findById(templateId, userId);
    if (!template) throw new Error('Template não encontrado');

    const createdTasks = [];
    for (const [index, item] of template.items.entries()) {
      const task = await tasksRepository.create({
        title: item.title,
        description: item.description,
        priority: item.priority,
        status: 'pending',
        order: index,
        user: { connect: { id: userId } },
        ...(dueDate && { due_date: new Date(dueDate) }),
        categories: {
          create: { category_id: template.category_id },
        },
        // 🆕 Injeta as subtarefas na Tarefa principal
        subtasks: {
          create: item.subtasks.map((sub, subIndex) => ({
            title: sub.title,
            order: subIndex,
          })),
        },
      });
      createdTasks.push(task);
    }

    return { message: `${createdTasks.length} tarefas criadas com sucesso`, count: createdTasks.length };
  },
};