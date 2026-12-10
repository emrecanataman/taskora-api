import { randomUUID } from 'node:crypto';
import { taskStore } from '../utils/fileUtils.js';
import { isValidTaskId, validateTask } from '../utils/taskValidation.js';

const EDITABLE_FIELDS = new Set(['title', 'description', 'project', 'assignee', 'status', 'priority']);
const SERVER_FIELDS = new Set(['id', 'createdAt', 'updatedAt']);
const MAX_ID_ATTEMPTS = 5;

export class TaskServiceError extends Error {
  constructor(code, message, cause) {
    super(message, { cause });
    this.name = 'TaskServiceError';
    this.code = code;
  }
}

function inputObject(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new TaskServiceError('INVALID_INPUT', 'Görev girdisi nesne olmalıdır.');
  }
}

function normalizedInput(input, { allowEmpty = false } = {}) {
  inputObject(input);
  if (!allowEmpty && Object.keys(input).length === 0) {
    throw new TaskServiceError('INVALID_INPUT', 'Güncelleme girdisi boş olamaz.');
  }
  for (const field of Object.keys(input)) {
    if (!EDITABLE_FIELDS.has(field)) {
      const message = SERVER_FIELDS.has(field) ? 'Sunucu tarafından yönetilen alan değiştirilemez.' : 'Bilinmeyen görev alanı.';
      throw new TaskServiceError('INVALID_INPUT', message);
    }
    if (typeof input[field] !== 'string') {
      throw new TaskServiceError('INVALID_INPUT', `${field} String olmalıdır.`);
    }
  }
  return Object.fromEntries(Object.entries(input).map(([field, value]) => [field, value.trim()]));
}

function storageError(error) {
  if (error instanceof TaskServiceError) return error;
  return new TaskServiceError('STORAGE_ERROR', 'Görev verisi işlenemedi.', error);
}

function findTask(tasks, id) {
  return tasks.find((task) => task.id.toLowerCase() === id.toLowerCase());
}

export function createTaskService(store = taskStore, { idGenerator = randomUUID, now = () => new Date().toISOString() } = {}) {
  async function getAllTasks() {
    try {
      const tasks = await store.readTasks();
      // Service, HTTP katmanından bağımsız olarak deterministik varsayılan sıralama uygular.
      return [...tasks].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    } catch (error) { throw storageError(error); }
  }

  async function getTaskById(id) {
    if (!isValidTaskId(id)) throw new TaskServiceError('INVALID_ID', 'id geçerli bir UUID v4 olmalıdır.');
    try {
      const task = findTask(await store.readTasks(), id);
      if (!task) throw new TaskServiceError('NOT_FOUND', 'Görev bulunamadı.');
      return task;
    } catch (error) { throw storageError(error); }
  }

  async function createTask(input) {
    const values = normalizedInput(input, { allowEmpty: true });
    if (!Object.hasOwn(values, 'title') || !Object.hasOwn(values, 'project')) {
      throw new TaskServiceError('INVALID_INPUT', 'title ve project zorunludur.');
    }
    const timestamp = now();
    const created = {
      id: idGenerator(), title: values.title, description: values.description ?? '', project: values.project,
      assignee: values.assignee ?? '', status: values.status ?? 'pending', priority: values.priority ?? 'medium',
      createdAt: timestamp, updatedAt: timestamp,
    };
    try { validateTask(created); } catch (error) {
      throw new TaskServiceError('INVALID_INPUT', error.message, error);
    }
    try {
      return await store.mutateTasks((tasks) => {
        let candidate = created;
        let attempts = 0;
        // UUID sunucu üretimidir; çakışmada istemciyi suçlamak yerine sınırlı sayıda yenilenir.
        while (tasks.some((task) => task.id.toLowerCase() === candidate.id.toLowerCase()) && attempts < MAX_ID_ATTEMPTS) {
          candidate = { ...candidate, id: idGenerator() };
          attempts += 1;
        }
        if (tasks.some((task) => task.id.toLowerCase() === candidate.id.toLowerCase())) {
          throw new TaskServiceError('STORAGE_ERROR', 'Benzersiz görev kimliği üretilemedi.');
        }
        tasks.push(candidate);
        return candidate;
      });
    } catch (error) { throw storageError(error); }
  }

  async function updateTask(id, input) {
    if (!isValidTaskId(id)) throw new TaskServiceError('INVALID_ID', 'id geçerli bir UUID v4 olmalıdır.');
    const values = normalizedInput(input);
    try {
      return await store.mutateTasks((tasks) => {
        // Bulma ve yazma aynı mutasyon kuyruğunda olduğundan paralel istekler veri kaybetmez.
        const current = findTask(tasks, id);
        if (!current) throw new TaskServiceError('NOT_FOUND', 'Görev bulunamadı.');
        const updated = { ...current, ...values, updatedAt: new Date(Math.max(Date.parse(now()), Date.parse(current.createdAt))).toISOString() };
        try { validateTask(updated); } catch (error) {
          throw new TaskServiceError('INVALID_INPUT', error.message, error);
        }
        Object.assign(current, updated);
        return current;
      });
    } catch (error) { throw storageError(error); }
  }

  async function deleteTask(id) {
    if (!isValidTaskId(id)) throw new TaskServiceError('INVALID_ID', 'id geçerli bir UUID v4 olmalıdır.');
    try {
      return await store.mutateTasks((tasks) => {
        const index = tasks.findIndex((task) => task.id.toLowerCase() === id.toLowerCase());
        if (index === -1) throw new TaskServiceError('NOT_FOUND', 'Görev bulunamadı.');
        tasks.splice(index, 1);
        return undefined;
      });
    } catch (error) { throw storageError(error); }
  }

  return { getAllTasks, getTaskById, createTask, updateTask, deleteTask };
}

const defaultService = createTaskService();
export const { getAllTasks, getTaskById, createTask, updateTask, deleteTask } = defaultService;
