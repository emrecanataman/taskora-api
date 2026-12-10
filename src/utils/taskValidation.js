export const TASK_FIELDS = Object.freeze([
  'id', 'title', 'description', 'project', 'assignee',
  'status', 'priority', 'createdAt', 'updatedAt',
]);

export const TASK_STATUSES = Object.freeze(['pending', 'in_progress', 'completed']);
export const TASK_PRIORITIES = Object.freeze(['low', 'medium', 'high']);

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const TEXT_LIMITS = { title: [1, 200], description: [0, 5000], project: [1, 100], assignee: [0, 100] };

// Service katmanı gibi HTTP dışı tüketiciler için ortak kimlik kuralı.
export function isValidTaskId(id) {
  return typeof id === 'string' && UUID_V4.test(id);
}

function isTimestamp(value) {
  if (!ISO_UTC.test(value)) return false;
  const time = new Date(value);
  return !Number.isNaN(time.getTime()) && time.toISOString() === value;
}

// Tam kayıt kontrolü HTTP isteğinden bağımsızdır; bozuk veriyi sessizce düzeltmez.
export function validateTask(task) {
  if (task === null || typeof task !== 'object' || Array.isArray(task)) {
    throw new Error('Görev bir nesne olmalıdır.');
  }
  if (Object.keys(task).length !== TASK_FIELDS.length || TASK_FIELDS.some((field) => !Object.hasOwn(task, field))) {
    throw new Error('Görev alanları eksik veya bilinmeyen alan içeriyor.');
  }
  for (const field of TASK_FIELDS) {
    if (typeof task[field] !== 'string') throw new Error(`${field} String olmalıdır.`);
  }
  if (!isValidTaskId(task.id)) throw new Error('id geçerli bir UUID v4 olmalıdır.');
  for (const [field, [min, max]] of Object.entries(TEXT_LIMITS)) {
    const value = task[field];
    if (value !== value.trim() || value.length < min || value.length > max) {
      throw new Error(`${field} geçerli uzunlukta ve dış boşluksuz olmalıdır.`);
    }
  }
  if (!TASK_STATUSES.includes(task.status)) throw new Error('status geçersiz.');
  if (!TASK_PRIORITIES.includes(task.priority)) throw new Error('priority geçersiz.');
  if (!isTimestamp(task.createdAt) || !isTimestamp(task.updatedAt)) throw new Error('Görev zamanı geçersiz.');
  if (task.updatedAt < task.createdAt) throw new Error('updatedAt, createdAt değerinden eski olamaz.');
}

// Dizi ve kimlik kontrolü, aynı UUID'nin harf büyüklüğü farkıyla yinelenmesini de yakalar.
export function validateTasks(tasks) {
  if (!Array.isArray(tasks)) throw new Error('Görev verisi bir dizi olmalıdır.');
  const ids = new Set();
  for (const task of tasks) {
    validateTask(task);
    const id = task.id.toLowerCase();
    if (ids.has(id)) throw new Error('Tekrarlanan görev kimliği.');
    ids.add(id);
  }
}
