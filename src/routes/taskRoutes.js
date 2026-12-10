import { Router } from 'express';
import { createTaskController } from '../controllers/taskController.js';

// Router, görev yollarını uygulama yapılandırmasından ayırır.
export function createTaskRouter(controller = createTaskController()) {
  const router = Router();
  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);
  return router;
}

const router = createTaskRouter();

export default router;
