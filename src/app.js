// ES Modules ile Express'i ve görev router'ını içe aktarırız.
import express from 'express';
import { createTaskController } from './controllers/taskController.js';
import { createTaskRouter } from './routes/taskRoutes.js';

// Uygulama nesnesi middleware ve rotaları bir araya getirir; port açmaz.
export function createApp(service) {
  const app = express();
  app.disable('x-powered-by');

// JSON gövdelerini ayrıştırır; kabul edilen gövde boyutunu 100 KB ile sınırlar.
  app.use(express.json({ limit: '100kb' }));

// Router içindeki yollar /tasks temel adresi altında çalışır.
  app.use('/tasks', createTaskRouter(createTaskController(service)));
  return app;
}

const app = createApp();
// Sunucu başlatma sorumluluğunu server.js dosyasında tutarız.
export default app;
