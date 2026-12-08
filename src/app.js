// ES Modules ile Express'i ve görev router'ını içe aktarırız.
import express from 'express';
import taskRoutes from './routes/taskRoutes.js';

// Uygulama nesnesi middleware ve rotaları bir araya getirir; port açmaz.
const app = express();
app.disable('x-powered-by');

// JSON gövdelerini ayrıştırır; kabul edilen gövde boyutunu 100 KB ile sınırlar.
app.use(express.json({ limit: '100kb' }));

// Router içindeki yollar /tasks temel adresi altında çalışır.
app.use('/tasks', taskRoutes);

// Sunucu başlatma sorumluluğunu server.js dosyasında tutarız.
export default app;
