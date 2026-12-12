import { prisma } from '../../../shared/database/prisma';

export const templatesRepository = {
  async create(userId: string, categoryId: string, name: string, description: string | null, items: any[]) {
    return prisma.checklistTemplate.create({
      data: {
        user_id: userId,
        category_id: categoryId,
        name,
        description,
        items: {
          create: items.map((item, index) => ({
            title: item.title,
            description: item.description || null,
            priority: item.priority || 'medium',
            order: item.order ?? index,
            // 🆕 Cria as subtarefas aninhadas
            subtasks: {
              create: (item.subtasks || []).map((sub: any, subIndex: number) => ({
                title: sub.title,
                order: subIndex,
              })),
            },
          })),
        },
      },
      include: { 
        items: { 
          orderBy: { order: 'asc' }, 
          include: { subtasks: { orderBy: { order: 'asc' } } } 
        } 
      },
    });
  },

  async findAllByUser(userId: string) {
    return prisma.checklistTemplate.findMany({
      where: { user_id: userId },
      include: {
        items: {
          orderBy: { order: 'asc' },
          include: { subtasks: { orderBy: { order: 'asc' } } },
        },
        category: true,
      },
      orderBy: { created_at: 'desc' },
    });
  },

  async findById(id: string, userId: string) {
    return prisma.checklistTemplate.findFirst({
      where: { id, user_id: userId },
      include: {
        items: {
          orderBy: { order: 'asc' },
          include: { subtasks: { orderBy: { order: 'asc' } } },
        },
        category: true,
      },
    });
  },

  async delete(id: string, userId: string) {
    return prisma.checklistTemplate.delete({
      where: { id, user_id: userId },
    });
  },
};