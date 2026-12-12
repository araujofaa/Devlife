import { FastifyInstance } from 'fastify';
import { templatesController } from '../controller/templates.controller';
import { authMiddleware } from '../../../shared/middleware/auth';

export async function templatesRoutes(fastify: FastifyInstance) {
  fastify.post('/', { preHandler: authMiddleware }, templatesController.create);
  fastify.get('/', { preHandler: authMiddleware }, templatesController.list);
  fastify.patch('/:id', { preHandler: authMiddleware }, templatesController.update); // 🆕
  fastify.delete('/:id', { preHandler: authMiddleware }, templatesController.delete);
  fastify.post('/:id/apply', { preHandler: authMiddleware }, templatesController.apply);
}