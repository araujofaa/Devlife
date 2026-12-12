import { prisma } from '../../../shared/database/prisma';
import { Category } from '@prisma/client';

export const categoriesRepository = {
  async create(data: {
    userId: string;
    name: string;
    color: string;
    icon: string;
  }): Promise<Category> {
    return prisma.category.create({
      data: {
        user_id: data.userId,
        name: data.name,
        color: data.color,
        icon: data.icon,
      },
    });
  },

  async findAllByUser(userId: string): Promise<Category[]> {
    return prisma.category.findMany({
      where: { user_id: userId },
      orderBy: { name: 'asc' },
    });
  },

  async findById(id: string, userId: string): Promise<Category | null> {
    return prisma.category.findFirst({
      where: { id, user_id: userId },
    });
  },

  async findByName(name: string, userId: string): Promise<Category | null> {
    return prisma.category.findFirst({
      where: { name, user_id: userId },
    });
  },

  async update(
    id: string,
    userId: string,
    data: Partial<{ name: string; color: string; icon: string }>
  ): Promise<Category> {
    await prisma.category.findFirstOrThrow({ where: { id, user_id: userId } });
    return prisma.category.update({ where: { id }, data });
  },

  async delete(id: string, userId: string): Promise<Category> {
    await prisma.category.findFirstOrThrow({ where: { id, user_id: userId } });
    return prisma.category.delete({ where: { id } });
  },

  // 🆕 OTIMIZAÇÃO: Estatísticas agrupadas por categoria
  async getStats(userId: string) {
    // 🆕 Filtro mágico de visibilidade: Minhas tarefas OU tarefas atribuídas a mim
    const visibilityFilter = {
      deleted_at: null,
      OR: [
        { user_id: userId, project_id: null }, 
        { assignee: { user_id: userId } } 
      ]
    };

    const [
      allTotal,
      allPending,
      allInProgress,
      allDone,
      groupedPending,
      groupedInProgress,
      groupedDone,
      groupedTotal,
      userCategories
    ] = await Promise.all([
      // Contagens Globais
      prisma.task.count({ where: visibilityFilter }),
      prisma.task.count({ where: { ...visibilityFilter, status: 'pending' } }),
      prisma.task.count({ where: { ...visibilityFilter, status: 'in_progress' } }),
      prisma.task.count({ where: { ...visibilityFilter, status: 'done' } }),

      // Agrupamento por Categoria (Pendentes)
      prisma.taskCategory.groupBy({
        by: ['category_id'],
        where: { task: { ...visibilityFilter, status: 'pending' } },
        _count: { task_id: true },
      }),
      // Agrupamento por Categoria (Em Progresso)
      prisma.taskCategory.groupBy({
        by: ['category_id'],
        where: { task: { ...visibilityFilter, status: 'in_progress' } },
        _count: { task_id: true },
      }),
      // Agrupamento por Categoria (Concluídas)
      prisma.taskCategory.groupBy({
        by: ['category_id'],
        where: { task: { ...visibilityFilter, status: 'done' } },
        _count: { task_id: true },
      }),
      // Agrupamento por Categoria (Total)
      prisma.taskCategory.groupBy({
        by: ['category_id'],
        where: { task: visibilityFilter },
        _count: { task_id: true },
      }),

      prisma.category.findMany({ where: { user_id: userId }, select: { id: true } })
    ]);

    const categories: Record<string, { pending: number; in_progress: number; done: number; total: number }> = {};
    
    userCategories.forEach(c => {
      categories[c.id] = { pending: 0, in_progress: 0, done: 0, total: 0 };
    });

    groupedPending.forEach(g => { if (categories[g.category_id]) categories[g.category_id].pending = g._count.task_id; });
    groupedInProgress.forEach(g => { if (categories[g.category_id]) categories[g.category_id].in_progress = g._count.task_id; });
    groupedDone.forEach(g => { if (categories[g.category_id]) categories[g.category_id].done = g._count.task_id; });
    groupedTotal.forEach(g => { if (categories[g.category_id]) categories[g.category_id].total = g._count.task_id; });

    return {
      allPending,
      allInProgress,
      allDone,
      allTotal,
      categories,
    };
  },

  // Relacionamentos com tarefas
  async addToTask(taskId: string, categoryId: string) {
    return prisma.taskCategory.create({
      data: { task_id: taskId, category_id: categoryId },
    });
  },

  async removeFromTask(taskId: string, categoryId: string) {
    return prisma.taskCategory.delete({
      where: { task_id_category_id: { task_id: taskId, category_id: categoryId } },
    });
  },

  async setTaskCategories(taskId: string, categoryIds: string[]) {
    // Remove todas e adiciona as novas (transação)
    return prisma.$transaction(async (tx) => {
      await tx.taskCategory.deleteMany({ where: { task_id: taskId } });
      if (categoryIds.length > 0) {
        await tx.taskCategory.createMany({
          data: categoryIds.map((categoryId) => ({
            task_id: taskId,
            category_id: categoryId,
          })),
        });
      }
    });
  },

  // Relacionamentos com notas
  async setNoteCategories(noteId: string, categoryIds: string[]) {
    return prisma.$transaction(async (tx) => {
      await tx.noteCategory.deleteMany({ where: { note_id: noteId } });
      if (categoryIds.length > 0) {
        await tx.noteCategory.createMany({
          data: categoryIds.map((categoryId) => ({
            note_id: noteId,
            category_id: categoryId,
          })),
        });
      }
    });
  },
};