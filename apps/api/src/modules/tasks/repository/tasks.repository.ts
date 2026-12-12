import { prisma } from '../../../shared/database/prisma';
import { Task, Prisma } from '@prisma/client';

const subtaskOrderBy: Prisma.SubtaskOrderByWithRelationInput[] = [
  { due_date: { sort: 'asc', nulls: 'last' } },
  { order: 'asc' },
  { created_at: 'asc' },
];

export const tasksRepository = {
  async create(data: Prisma.TaskCreateInput): Promise<Task> {
    return prisma.task.create({ data });
  },

  async findById(id: string, userId: string) {
    return prisma.task.findFirst({
      where: { 
        id, 
        OR: [
          { user_id: userId },
          { assignee: { user_id: userId } } // 🆕 Permite que o membro acesse a tarefa
        ],
        deleted_at: null 
      },
      include: {
        subtasks: { orderBy: subtaskOrderBy },
        categories: { include: { category: true } },
      },
    });
  },

  async findAll(
    userId: string,
    filters: {
      search?: string;
      priority?: string;
      status?: string;
      categoryId?: string;
      due_date_from?: Date;
      due_date_to?: Date;
      page: number;
      limit: number;
      include_assigned?: boolean;
    }
  ) {
    const { search, priority, status, categoryId, due_date_from, due_date_to, page, limit, include_assigned } = filters;
    const skip = (page - 1) * limit;

    const AND_CONDITIONS: Prisma.TaskWhereInput[] = [];

    if (search) {
      AND_CONDITIONS.push({
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (due_date_from || due_date_to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (due_date_from) dateFilter.gte = due_date_from;
      if (due_date_to) dateFilter.lte = due_date_to;

      AND_CONDITIONS.push({
        OR: [
          { due_date: dateFilter },
          { subtasks: { some: { due_date: dateFilter } } },
        ],
      });
    }

    const visibilityFilter: Prisma.TaskWhereInput = include_assigned
      ? {
          OR: [
            { user_id: userId, project_id: null },
            { assignee: { user_id: userId } }
          ]
        }
      : { user_id: userId, project_id: null };

    const where: Prisma.TaskWhereInput = {
      deleted_at: null,
      ...visibilityFilter,
      ...(priority && { priority }),
      ...(status && status !== 'all' && { status }), 
      ...(categoryId && { categories: { some: { category_id: categoryId } } }),
      ...(AND_CONDITIONS.length > 0 && { AND: AND_CONDITIONS }),
    };

    const orderBy: any =
      status === 'done'
        ? [{ updated_at: 'desc' }]
        : [
            { due_date: { sort: 'asc', nulls: 'last' } },
            { order: 'asc' },
            { created_at: 'desc' },
          ];

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          subtasks: { orderBy: subtaskOrderBy },
          categories: { include: { category: true } },
          project: { select: { name: true } },
        },
      }),
      prisma.task.count({ where }),
    ]);

    return { tasks, total, page, limit };
  },

  // 🆕 Atualizado para permitir que o responsável (assignee) edite
  async update(id: string, userId: string, data: Prisma.TaskUpdateInput): Promise<Task> {
    const task = await prisma.task.findFirst({
      where: {
        id,
        OR: [
          { user_id: userId }, // Dono
          { assignee: { user_id: userId } } // Responsável
        ]
      }
    });

    if (!task) throw new Error('Tarefa não encontrada ou você não tem permissão.');
    
    return prisma.task.update({ where: { id }, data });
  },

  // 🆕 Excluir continua restrito ao dono
  async delete(id: string, userId: string): Promise<Task> {
    await prisma.task.findFirstOrThrow({ where: { id, user_id: userId } });
    return prisma.task.update({
      where: { id },
      data: { deleted_at: new Date() },
    });
  },

  async clearCompleted(userId: string): Promise<number> {
    const result = await prisma.task.updateMany({
      where: { user_id: userId, status: 'done', deleted_at: null, project_id: null },
      data: { deleted_at: new Date() },
    });
    return result.count;
  },

  async getCounts(userId: string) {
    const [pending, in_progress, done] = await Promise.all([
      prisma.task.count({ where: { user_id: userId, status: 'pending', deleted_at: null, project_id: null } }),
      prisma.task.count({ where: { user_id: userId, status: 'in_progress', deleted_at: null, project_id: null } }),
      prisma.task.count({ where: { user_id: userId, status: 'done', deleted_at: null, project_id: null } }),
    ]);
    return { pending, in_progress, done, total: pending + in_progress + done };
  },
};