import { createTaskService } from '../services/taskService.js';
import { AppError } from '../middleware/errorHandler.js';

function rejectQuery(req) {
  if (!req.query || Object.keys(req.query).length === 0) return false;
  throw new AppError('INVALID_QUERY', 400, 'Sorgu parametreleri geçersiz.');
}

function run(handler) {
  return async (req, res, next) => {
    try { await handler(req, res); } catch (error) {
      // Express'in route/router özel değerlerini normal akışa sokmamak için Error'a çevir.
      next(error instanceof Error ? error : new Error('Beklenmeyen hata.'));
    }
  };
}

export function createTaskController(service = createTaskService()) {
  return {
    create: run(async (req, res) => {
      rejectQuery(req);
      const task = await service.createTask(req.body);
      res.location(`/tasks/${task.id}`).status(201).json(task);
    }),
    list: run(async (req, res) => {
      rejectQuery(req);
      const data = await service.getAllTasks();
      res.status(200).json({ data, meta: { total: data.length } });
    }),
    getById: run(async (req, res) => {
      rejectQuery(req);
      // Controller yalnızca HTTP sözleşmesini yönetir; görev bulma servise aittir.
      res.status(200).json(await service.getTaskById(req.params.id));
    }),
    update: run(async (req, res) => {
      rejectQuery(req);
      res.status(200).json(await service.updateTask(req.params.id, req.body));
    }),
    remove: run(async (req, res) => {
      rejectQuery(req);
      await service.deleteTask(req.params.id); res.status(204).send();
    }),
  };
}

const controller = createTaskController();
export const { create, list, getById, update, remove } = controller;
