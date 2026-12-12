import { FastifyReply } from 'fastify';
import { templatesService } from '../service/templates.service';
import { AuthRequest } from '../../../shared/middleware/auth';
import { z } from 'zod';

const templateSubtaskSchema = z.object({
  title: z.string().min(1, 'Título da subtarefa é obrigatório'),
});

const templateItemSchema = z.object({
  title: z.string().min(1, 'Título da tarefa é obrigatório'),
  description: z.string().optional().nullable(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  subtasks: z.array(templateSubtaskSchema).optional().default([]), // 🆕 Validação
});

const createTemplateSchema = z.object({
  categoryId: z.string(),
  name: z.string().min(1, 'Nome do template é obrigatório'),
  description: z.string().optional().nullable(),
  items: z.array(templateItemSchema).min(1, 'O template precisa ter pelo menos uma tarefa'),
});

const updateTemplateSchema = z.object({
  name: z.string().min(1, 'Nome do template é obrigatório'),
  description: z.string().optional().nullable(),
  items: z.array(templateItemSchema).min(1, 'O template precisa ter pelo menos uma tarefa'),
});

const applyTemplateSchema = z.object({
  dueDate: z.string().datetime().optional(),
});

export const templatesController = {
  async create(request: AuthRequest, reply: FastifyReply) {
    try {
      const userId = request.user!.id;
      const data = createTemplateSchema.parse(request.body);
      const template = await templatesService.create(userId, data);
      return reply.status(201).send({ success: true, data: template });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { message: err.message } });
    }
  },

  async list(request: AuthRequest, reply: FastifyReply) {
    try {
      const userId = request.user!.id;
      const templates = await templatesService.list(userId);
      return reply.send({ success: true, data: templates });
    } catch (err: any) {
      return reply.status(500).send({ success: false, error: { message: err.message } });
    }
  },

  async update(request: AuthRequest, reply: FastifyReply) {
    try {
      const userId = request.user!.id;
      const { id } = request.params as { id: string };
      const data = updateTemplateSchema.parse(request.body);
      const template = await templatesService.update(userId, id, data);
      return reply.send({ success: true, data: template });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { message: err.message } });
    }
  },

  async delete(request: AuthRequest, reply: FastifyReply) {
    try {
      const userId = request.user!.id;
      const { id } = request.params as { id: string };
      await templatesService.delete(userId, id);
      return reply.send({ success: true, message: 'Template excluído' });
    } catch (err: any) {
      return reply.status(404).send({ success: false, error: { message: err.message } });
    }
  },

  async apply(request: AuthRequest, reply: FastifyReply) {
    try {
      const userId = request.user!.id;
      const { id } = request.params as { id: string };
      const data = applyTemplateSchema.parse(request.body || {});
      const result = await templatesService.applyTemplate(userId, id, data.dueDate);
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: { message: err.message } });
    }
  },
};