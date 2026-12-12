import { FastifyInstance } from 'fastify';
import { projectsController } from '../controller/projects.controller';
import { authMiddleware } from '../../../shared/middleware/auth';

export async function projectsRoutes(fastify: FastifyInstance) {
  fastify.post('/', { preHandler: authMiddleware }, projectsController.create);
  fastify.get('/', { preHandler: authMiddleware }, projectsController.list);
  fastify.get('/:id', { preHandler: authMiddleware }, projectsController.getById);
  fastify.patch('/:id', { preHandler: authMiddleware }, projectsController.update);
  fastify.delete('/:id', { preHandler: authMiddleware }, projectsController.delete);
  
  fastify.post('/:id/phases/complete', { preHandler: authMiddleware }, projectsController.completePhase);
  fastify.patch('/:id/phases/:phaseType', { preHandler: authMiddleware }, projectsController.updatePhase);
  fastify.post('/:id/phases/:phaseType/tasks', { preHandler: authMiddleware }, projectsController.createPhaseTask);

  fastify.patch('/:id/tasks/reorder', { preHandler: authMiddleware }, projectsController.reorderTasks);
  fastify.patch('/:id/tasks/:taskId', { preHandler: authMiddleware }, projectsController.updateTaskDetails);

  fastify.post('/:id/milestones', { preHandler: authMiddleware }, projectsController.createMilestone);
  fastify.patch('/:id/milestones/:milestoneId', { preHandler: authMiddleware }, projectsController.updateMilestone);
  fastify.delete('/:id/milestones/:milestoneId', { preHandler: authMiddleware }, projectsController.deleteMilestone);

  fastify.post('/:id/risks', { preHandler: authMiddleware }, projectsController.createRisk);
  fastify.patch('/:id/risks/:riskId', { preHandler: authMiddleware }, projectsController.updateRisk);
  fastify.delete('/:id/risks/:riskId', { preHandler: authMiddleware }, projectsController.deleteRisk);

  fastify.post('/:id/members', { preHandler: authMiddleware }, projectsController.createMember);
  fastify.delete('/:id/members/:memberId', { preHandler: authMiddleware }, projectsController.deleteMember);
}