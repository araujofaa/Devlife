import { prisma } from '../../../shared/database/prisma';
import { Task } from '@prisma/client';

export function calculateNextDueDate(currentDate: Date, type: string, interval: number = 1): Date {
  const next = new Date(currentDate);
  switch (type) {
    case 'daily': next.setDate(next.getDate() + interval); break;
    case 'weekly': next.setDate(next.getDate() + interval * 7); break;
    case 'monthly': next.setMonth(next.getMonth() + interval); break;
    case 'yearly': next.setFullYear(next.getFullYear() + interval); break;
    default: throw new Error('Tipo de recorrência inválido');
  }
  return next;
}

export async function createNextOccurrence(task: Task): Promise<Task | null> {
  if (!task.recurrence_type || !task.due_date) return null;

  const nextDueDate = calculateNextDueDate(
    new Date(task.due_date),
    task.recurrence_type,
    task.recurrence_interval || 1
  );

  if (task.recurrence_end_date && nextDueDate > new Date(task.recurrence_end_date)) {
    console.log(`[Recorrência] Série terminou para tarefa ${task.id}`);
    return null;
  }

  const categories = await prisma.taskCategory.findMany({
    where: { task_id: task.id },
    select: { category_id: true },
  });

  // 🆕 O motor já está herdando project_id e phase_id
  const newTask = await prisma.task.create({
    data: {
      user_id: task.user_id,
      title: task.title,
      description: task.description,
      priority: task.priority,
      status: 'pending',
      due_date: nextDueDate,
      recurrence_type: task.recurrence_type,
      recurrence_interval: task.recurrence_interval,
      recurrence_end_date: task.recurrence_end_date,
      recurrence_parent_id: task.recurrence_parent_id || task.id,
      project_id: task.project_id, // ✅ Corrigido
      phase_id: task.phase_id,     // ✅ Corrigido
      order: task.order,
      categories: {
        create: categories.map((c) => ({ category_id: c.category_id })),
      },
      subtasks: {
        create: await prisma.subtask
          .findMany({ where: { task_id: task.id }, orderBy: { order: 'asc' } })
          .then((subtasks) => subtasks.map((s) => ({ title: s.title, completed: false, order: s.order }))),
      },
    },
  });

  console.log(`[Recorrência] Nova ocorrência criada: ${newTask.id} para ${nextDueDate}`);
  return newTask;
}