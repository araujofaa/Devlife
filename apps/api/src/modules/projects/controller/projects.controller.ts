import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { projectsService } from '../service/projects.service';
import {
  createProjectSchema, updateProjectSchema, listProjectsQuerySchema, projectIdParamSchema, completePhaseSchema, updatePhaseSchema, 
  createProjectTaskSchema, updateProjectTaskSchema, reorderTasksSchema, createMilestoneSchema, updateMilestoneSchema, 
  createRiskSchema, updateRiskSchema, createMemberSchema 
} from '../schemas/projects.schemas';

function handleError(reply: FastifyReply, error: unknown) {
  if (error instanceof ZodError) return reply.code(400).send({ success: false, message: 'Dados inválidos', issues: error.flatten().fieldErrors });
  if (error instanceof Error) return reply.code(400).send({ success: false, message: error.message });
  throw error;
}

export const projectsController = {
  async create(request: FastifyRequest, reply: FastifyReply) {
    try {
      const body = createProjectSchema.parse(request.body);
      const project = await projectsService.create((request as any).user.id, body);
      return reply.code(201).send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async list(request: FastifyRequest, reply: FastifyReply) {
    try {
      const query = listProjectsQuerySchema.parse(request.query);
      const projects = await projectsService.list((request as any).user.id, query);
      return reply.send({ success: true, data: projects });
    } catch (error) { return handleError(reply, error); }
  },

  async getById(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const project = await projectsService.getById((request as any).user.id, id);
      if (!project) return reply.code(404).send({ success: false, message: 'Projeto não encontrado' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async update(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const body = updateProjectSchema.parse(request.body);
      const project = await projectsService.update((request as any).user.id, id, body);
      if (!project) return reply.code(404).send({ success: false, message: 'Projeto não encontrado' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async delete(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const result = await projectsService.delete((request as any).user.id, id);
      if (!result) return reply.code(404).send({ success: false, message: 'Projeto não encontrado' });
      return reply.send({ success: true, data: result });
    } catch (error) { return handleError(reply, error); }
  },

  async completePhase(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const { phase_type } = completePhaseSchema.parse(request.body);
      const project = await projectsService.completePhase((request as any).user.id, id, phase_type);
      if (!project) return reply.code(404).send({ success: false, message: 'Projeto não encontrado' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async updatePhase(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, phaseType } = request.params as { id: string, phaseType: string };
      const body = updatePhaseSchema.parse(request.body);
      const project = await projectsService.updatePhase((request as any).user.id, id, phaseType, body);
      if (!project) return reply.code(404).send({ success: false, message: 'Fase não encontrada' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async createPhaseTask(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, phaseType } = request.params as { id: string, phaseType: string };
      const body = createProjectTaskSchema.parse(request.body);
      const project = await projectsService.createTask((request as any).user.id, id, phaseType, body);
      if (!project) return reply.code(404).send({ success: false, message: 'Projeto ou fase não encontrada' });
      return reply.code(201).send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async updateTaskDetails(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, taskId } = request.params as { id: string, taskId: string };
      const body = updateProjectTaskSchema.parse(request.body);
      const project = await projectsService.updateTaskDetails((request as any).user.id, id, taskId, body);
      if (!project) return reply.code(404).send({ success: false, message: 'Tarefa não encontrada' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async reorderTasks(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = request.params as { id: string };
      const { orderedIds } = reorderTasksSchema.parse(request.body);
      const project = await projectsService.reorderTasks((request as any).user.id, id, orderedIds);
      if (!project) return reply.code(404).send({ success: false, message: 'Projeto não encontrado' });
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async createMilestone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const body = createMilestoneSchema.parse(request.body);
      const project = await projectsService.createMilestone((request as any).user.id, id, body);
      return reply.code(201).send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async updateMilestone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, milestoneId } = request.params as { id: string, milestoneId: string };
      const body = updateMilestoneSchema.parse(request.body);
      const project = await projectsService.updateMilestone((request as any).user.id, id, milestoneId, body);
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async deleteMilestone(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, milestoneId } = request.params as { id: string, milestoneId: string };
      const project = await projectsService.deleteMilestone((request as any).user.id, id, milestoneId);
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async createRisk(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const body = createRiskSchema.parse(request.body);
      const project = await projectsService.createRisk((request as any).user.id, id, body);
      return reply.code(201).send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async updateRisk(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, riskId } = request.params as { id: string, riskId: string };
      const body = updateRiskSchema.parse(request.body);
      const project = await projectsService.updateRisk((request as any).user.id, id, riskId, body);
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async deleteRisk(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, riskId } = request.params as { id: string, riskId: string };
      const project = await projectsService.deleteRisk((request as any).user.id, id, riskId);
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async createMember(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id } = projectIdParamSchema.parse(request.params);
      const body = createMemberSchema.parse(request.body);
      const project = await projectsService.createMember((request as any).user.id, id, body);
      return reply.code(201).send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },

  async deleteMember(request: FastifyRequest, reply: FastifyReply) {
    try {
      const { id, memberId } = request.params as { id: string, memberId: string };
      const project = await projectsService.deleteMember((request as any).user.id, id, memberId);
      return reply.send({ success: true, data: project });
    } catch (error) { return handleError(reply, error); }
  },
};