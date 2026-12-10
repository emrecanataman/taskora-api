import { Router } from 'express';
import express from 'express';
import { createTaskController } from '../controllers/taskController.js';
import { AppError } from '../middleware/errorHandler.js';

// Router, görev yollarını uygulama yapılandırmasından ayırır.
export function createTaskRouter(controller = createTaskController()) {
  const router = Router();
  const requireJson = (request, response, next) => {
    if (!request.is('application/json')) return next(new AppError('UNSUPPORTED_MEDIA_TYPE', 415, 'Content-Type application/json olmalıdır.'));
    next();
  };
  const parseJson = express.json({ limit: '100kb' });
  // Gövde middleware'leri router eşleştikten sonra çalışır; tanımsız yollar etkilenmez.
  router.post('/', requireJson, parseJson, controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.patch('/:id', requireJson, parseJson, controller.update);
  router.delete('/:id', controller.remove);
  return router;
}

const router = createTaskRouter();

export default router;
