import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTaskStore } from '../src/utils/fileUtils.js';
import { createTaskService } from '../src/services/taskService.js';

async function fixture(fn, operations, options) {
  const dir = await mkdtemp(join(tmpdir(), 'task-service-'));
  const file = join(dir, 'tasks.json');
  try {
    await writeFile(file, '[]\n');
    return await fn({ file, service: createTaskService(createTaskStore(file, operations), options) });
  } finally { await rm(dir, { recursive: true, force: true }); }
}

const input = (overrides = {}) => ({ title: '  Görev  ', project: '  Proje  ', ...overrides });

test('boş liste ve geçerli görev oluşturma varsayılanları üretir', () => fixture(async ({ service }) => {
  assert.deepEqual(await service.getAllTasks(), []);
  const created = await service.createTask(input({ description: '  Açıklama ', assignee: '  ayse ' }));
  assert.match(created.id, /^[0-9a-f-]{36}$/i);
  assert.equal(created.title, 'Görev'); assert.equal(created.project, 'Proje');
  assert.equal(created.description, 'Açıklama'); assert.equal(created.assignee, 'ayse');
  assert.equal(created.status, 'pending'); assert.equal(created.priority, 'medium');
  assert.equal(created.createdAt, created.updatedAt);
}));

test('POST zorunlu alanları, türleri, seçenekleri ve bilinmeyen alanları reddeder', () => fixture(async ({ service, file }) => {
  const before = await readFile(file, 'utf8');
  const invalid = [ {}, { title: '', project: 'P' }, { title: 'T' }, { title: 'T', project: '' },
    { title: 1, project: 'P' }, { title: 'T', project: 'P', status: 'bad' },
    { title: 'T', project: 'P', priority: 'bad' }, { title: 'T', project: 'P', extra: 'x' },
    { title: 'T', project: 'P', id: '550e8400-e29b-41d4-a716-446655440000' },
    { title: 'x'.repeat(201), project: 'P' }, { title: 'T', project: 'P', description: 'x'.repeat(5001) } ];
  for (const body of invalid) {
    await assert.rejects(service.createTask(body), (error) => error.code === 'INVALID_INPUT');
    assert.equal(await readFile(file, 'utf8'), before);
  }
}));

test('listeleme createdAt ve eşit tarihte id sıralamasını deterministik uygular', () => fixture(async ({ service }) => {
  const tasks = await Promise.all([
    service.createTask(input({ title: 'Geç' })), service.createTask(input({ title: 'Erken' })),
    service.createTask(input({ title: 'Eşit düşük' })), service.createTask(input({ title: 'Eşit yüksek' })),
  ]);
  assert.deepEqual((await service.getAllTasks()).map((task) => task.id), [tasks[1].id, tasks[3].id, tasks[2].id, tasks[0].id]);
  assert.equal((await service.getTaskById(tasks[0].id.toUpperCase())).id, tasks[0].id);
  await assert.rejects(service.getTaskById('not-id'), (error) => error.code === 'INVALID_ID');
  await assert.rejects(service.getTaskById('550e8400-e29b-41d4-a716-446655440000'), (error) => error.code === 'NOT_FOUND');
}, undefined, { idGenerator: (() => { const ids = ['550e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001']; return () => ids.shift(); })(), now: (() => { const dates = ['2026-12-09T12:00:00.000Z', '2026-12-09T10:00:00.000Z', '2026-12-09T11:00:00.000Z', '2026-12-09T11:00:00.000Z']; return () => dates.shift(); })() }));

test('UUID çakışması yeni sunucu kimliğiyle aşılır', () => fixture(async ({ service }) => {
  const first = await service.createTask(input());
  const second = await service.createTask(input({ title: 'İkinci' }));
  assert.notEqual(first.id, second.id);
}, undefined, { idGenerator: (() => { const ids = ['550e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002']; return () => ids.shift(); })() }));

test('UUID yeniden üretim sınırı aşılırsa dosya korunur ve STORAGE_ERROR döner', () => fixture(async ({ service, file }) => {
  const first = await service.createTask(input()); const before = await readFile(file, 'utf8');
  await assert.rejects(service.createTask(input({ title: 'Çakışan' })), (error) => error.code === 'STORAGE_ERROR');
  assert.equal(await readFile(file, 'utf8'), before);
}, undefined, { idGenerator: () => '550e8400-e29b-41d4-a716-446655440001' }));

test('PATCH alanları korur, atamayı kaldırır ve geçersiz girdiyi yazmaz', () => fixture(async ({ service, file }) => {
  const created = await service.createTask(input({ description: 'eski', assignee: 'ayse' }));
  const updated = await service.updateTask(created.id, { title: ' yeni ', assignee: '' });
  assert.equal(updated.title, 'yeni'); assert.equal(updated.description, 'eski'); assert.equal(updated.assignee, '');
  assert.equal(updated.id, created.id); assert.equal(updated.createdAt, created.createdAt);
  const before = await readFile(file, 'utf8');
  for (const bad of [{}, { title: 4 }, { id: created.id }, { unknown: 'x' }, { status: 'bad' }]) {
    await assert.rejects(service.updateTask(created.id, bad), (error) => error.code === 'INVALID_INPUT');
    assert.equal(await readFile(file, 'utf8'), before);
  }
}));

test('PATCH updatedAt değişir; id ve createdAt korunur', () => fixture(async ({ service }) => {
  const created = await service.createTask(input());
  const updated = await service.updateTask(created.id, { status: 'completed' });
  assert.equal(updated.id, created.id); assert.equal(updated.createdAt, '2026-12-09T10:00:00.000Z');
  assert.equal(updated.updatedAt, '2026-12-09T11:00:00.000Z');
}, undefined, { now: (() => { const times = ['2026-12-09T10:00:00.000Z', '2026-12-09T11:00:00.000Z']; return () => times.shift(); })() }));

test('aynı görevin farklı alanları eşzamanlı güncellenince ikisi de kalır', () => fixture(async ({ service }) => {
  const created = await service.createTask(input());
  await Promise.all([service.updateTask(created.id, { status: 'completed' }), service.updateTask(created.id, { priority: 'high' })]);
  const saved = await service.getTaskById(created.id);
  assert.equal(saved.status, 'completed'); assert.equal(saved.priority, 'high');
  assert.equal(saved.id, created.id); assert.equal(saved.createdAt, created.createdAt);
}));

test('silme kalıcıdır ve tekrar silme bulunamayan hatası verir', () => fixture(async ({ service }) => {
  const created = await service.createTask(input());
  assert.equal(await service.deleteTask(created.id), undefined);
  await assert.rejects(service.getTaskById(created.id), (error) => error.code === 'NOT_FOUND');
  await assert.rejects(service.deleteTask(created.id), (error) => error.code === 'NOT_FOUND');
}));

test('eşzamanlı oluşturma ve güncellemelerde kayıt kaybı olmaz', () => fixture(async ({ service }) => {
  const created = await Promise.all(Array.from({ length: 10 }, (_, i) => service.createTask(input({ title: `Görev ${i}` }))));
  await Promise.all(created.map((task, i) => service.updateTask(task.id, { priority: i % 2 ? 'high' : 'low' })));
  const saved = await service.getAllTasks();
  assert.equal(saved.length, 10); assert.equal(new Set(saved.map((task) => task.id)).size, 10);
  assert.deepEqual(saved.map((task) => task.priority).sort(), ['high', 'high', 'high', 'high', 'high', 'low', 'low', 'low', 'low', 'low']);
}));

test('depolama hatası istemci girdisi hatasından ayrıdır', async () => {
  const service = createTaskService({
    readTasks: async () => { throw Object.assign(new Error('disk'), { code: 'EIO' }); },
    mutateTasks: async () => { throw Object.assign(new Error('disk'), { code: 'EIO' }); },
  });
  await assert.rejects(service.getAllTasks(), (error) => error.code === 'STORAGE_ERROR');
  await assert.rejects(service.createTask({ title: 'T', project: 'P' }), (error) => error.code === 'STORAGE_ERROR');
  await assert.rejects(service.updateTask('550e8400-e29b-41d4-a716-446655440000', { title: 'T' }), (error) => error.code === 'STORAGE_ERROR');
  await assert.rejects(service.deleteTask('550e8400-e29b-41d4-a716-446655440000'), (error) => error.code === 'STORAGE_ERROR');
  await assert.rejects(service.createTask({ title: '', project: 'P' }), (error) => error.code === 'INVALID_INPUT');
});
