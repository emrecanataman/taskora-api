// ES Modules ile Express'i ve görev router'ını içe aktarırız.
import express from 'express';
import { createTaskController } from './controllers/taskController.js';
import { createTaskRouter } from './routes/taskRoutes.js';
import logger from './middleware/logger.js';
import errorHandler, { AppError } from './middleware/errorHandler.js';

// Uygulama nesnesi middleware ve rotaları bir araya getirir; port açmaz.
export function createApp(service, { requestLogger = logger } = {}) {
  const app = express();
  app.disable('x-powered-by');

  // Logger parser ve router'dan önce çalışarak hatalı istekleri de kaydeder.
  app.use(requestLogger);

// Router içindeki yollar /tasks temel adresi altında çalışır.
  app.use('/tasks', createTaskRouter(createTaskController(service)));
  app.use((request, response, next) => next(new AppError('ROUTE_NOT_FOUND', 404, 'Endpoint bulunamadı.')));
  app.use(errorHandler);
  return app;
}

const app = createApp();
// Sunucu başlatma sorumluluğunu server.js dosyasında tutarız.
export default app;
