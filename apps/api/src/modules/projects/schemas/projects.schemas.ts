import { z } from 'zod';
import { PHASE_ORDER } from '../template/project-template';

export const PROJECT_STATUS = ['active', 'paused', 'completed', 'cancelled'] as const;

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(1, 'Nome é obrigatório').max(200, 'Nome muito longo'),
    description: z.string().trim().max(5000).optional(),
    category_id: z.string().cuid().nullable().optional(),
    start_date: z.coerce.date().optional(),
    due_date: z.coerce.date().optional(),
  })
  .refine((data) => !data.start_date || !data.due_date || data.due_date >= data.start_date, { message: 'due_date deve ser >= start_date', path: ['due_date'] });

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(PROJECT_STATUS).optional(),
    category_id: z.string().cuid().nullable().optional(),
    start_date: z.coerce.date().nullable().optional(),
    due_date: z.coerce.date().nullable().optional(),
  })
  .refine((data) => !data.start_date || !data.due_date || data.due_date >= data.start_date, { message: 'due_date deve ser >= start_date', path: ['due_date'] });

export const projectIdParamSchema = z.object({ id: z.string().cuid('ID inválido') });
export const listProjectsQuerySchema = z.object({ status: z.enum(PROJECT_STATUS).optional() });
export const completePhaseSchema = z.object({ phase_type: z.enum(PHASE_ORDER) });
export const updatePhaseSchema = z.object({
  started_at: z.coerce.date().nullable().optional(),
  completed_at: z.coerce.date().nullable().optional(),
});

export const createProjectTaskSchema = z.object({
  title: z.string().trim().min(1, 'O título é obrigatório').max(200, 'Título muito longo'),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  due_date: z.coerce.date().nullable().optional(),
  assignee_id: z.string().cuid().nullable().optional(),
});

export const updateProjectTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  due_date: z.coerce.date().nullable().optional(),
  status: z.enum(['pending', 'in_progress', 'done']).optional(),
  assignee_id: z.string().cuid().nullable().optional(),
});

export const reorderTasksSchema = z.object({
  orderedIds: z.array(z.string().cuid()),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1, 'O título é obrigatório').max(200),
  date: z.coerce.date(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  date: z.coerce.date().optional(),
  reached: z.boolean().optional(),
});

export const createRiskSchema = z.object({
  description: z.string().trim().min(1, 'A descrição é obrigatória').max(500),
  impact: z.enum(['low', 'medium', 'high']).default('medium'),
  mitigation: z.string().trim().max(1000).nullable().optional(),
});

export const updateRiskSchema = z.object({
  description: z.string().trim().min(1).max(500).optional(),
  impact: z.enum(['low', 'medium', 'high']).optional(),
  mitigation: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(['open', 'mitigated', 'occurred']).optional(),
});

// 🆕 Convite de membro por email
export const createMemberSchema = z.object({
  email: z.string().email('E-mail inválido'),
  role: z.string().trim().max(100).nullable().optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;