import { createTaskService } from '../services/taskService.js';

const errorMap = {
  INVALID_INPUT: [400, 'VALIDATION_ERROR', 'İstek verileri geçersiz.'],
  INVALID_ID: [400, 'INVALID_ID', 'Görev kimliği geçerli bir UUID v4 olmalıdır.'],
  NOT_FOUND: [404, 'TASK_NOT_FOUND', 'Görev bulunamadı.'],
  STORAGE_ERROR: [500, 'INTERNAL_ERROR', 'İşlem sırasında bir sunucu hatası oluştu.'],
};

function sendError(res, error) {
  const mapped = error && typeof error === 'object' ? errorMap[error.code] : undefined;
  const [status, code, message] = mapped ?? errorMap.STORAGE_ERROR;
  return res.status(status).json({ error: { code, message } });
}

function rejectQuery(req, res) {
  if (!req.query || Object.keys(req.query).length === 0) return false;
  res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Bu aşamada sorgu parametreleri desteklenmiyor.' } });
  return true;
}

function run(handler) {
  return async (req, res) => {
    try { await handler(req, res); } catch (error) { sendError(res, error); }
  };
}

export function createTaskController(service = createTaskService()) {
  return {
    create: run(async (req, res) => {
      if (rejectQuery(req, res)) return;
      const task = await service.createTask(req.body);
      res.location(`/tasks/${task.id}`).status(201).json(task);
    }),
    list: run(async (req, res) => {
      if (rejectQuery(req, res)) return;
      const data = await service.getAllTasks();
      res.status(200).json({ data, meta: { total: data.length } });
    }),
    getById: run(async (req, res) => {
      if (rejectQuery(req, res)) return;
      // Controller yalnızca HTTP sözleşmesini yönetir; görev bulma servise aittir.
      res.status(200).json(await service.getTaskById(req.params.id));
    }),
    update: run(async (req, res) => {
      if (rejectQuery(req, res)) return;
      res.status(200).json(await service.updateTask(req.params.id, req.body));
    }),
    remove: run(async (req, res) => {
      if (rejectQuery(req, res)) return;
      await service.deleteTask(req.params.id); res.status(204).send();
    }),
  };
}

const controller = createTaskController();
export const { create, list, getById, update, remove } = controller;
