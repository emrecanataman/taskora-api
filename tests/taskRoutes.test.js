import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { createTaskService } from '../src/services/taskService.js';
import { createTaskStore } from '../src/utils/fileUtils.js';

async function fixture(fn, operations, serviceFactory = (file) => createTaskService(createTaskStore(file, operations))) {
  const dir = await mkdtemp(join(tmpdir(), 'task-http-')); const file = join(dir, 'tasks.json');
  await writeFile(file, '[]\n');
  const server = createServer(createApp(serviceFactory(file)));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address(); const url = `http://127.0.0.1:${port}`;
  try { return await fn({ url, file }); }
  finally { await new Promise((resolve) => server.close(resolve)); await rm(dir, { recursive: true, force: true }); }
}

const body = { title: 'Görev', project: 'Proje', description: 'Açıklama' };

test('HTTP CRUD akışı doğru durum kodları ve kalıcılık sağlar', () => fixture(async ({ url, file }) => {
  let response = await fetch(`${url}/tasks`); assert.equal(response.status, 200); assert.deepEqual((await response.json()).meta, { total: 0 });
  response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 201); const created = await response.json(); assert.equal(response.headers.get('location'), `/tasks/${created.id}`);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [created]);
  response = await fetch(`${url}/tasks/${created.id.toUpperCase()}`); assert.equal(response.status, 200); assert.equal((await response.json()).id, created.id);
  response = await fetch(`${url}/tasks/${created.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'completed' }) });
  assert.equal(response.status, 200); const updated = await response.json(); assert.equal(updated.status, 'completed'); assert.equal(updated.project, 'Proje');
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [updated]);
  response = await fetch(`${url}/tasks`); assert.deepEqual((await response.json()).meta, { total: 1 });
  response = await fetch(`${url}/tasks/${created.id}`, { method: 'DELETE' }); assert.equal(response.status, 204); assert.equal(await response.text(), '');
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), []);
  response = await fetch(`${url}/tasks/${created.id}`); assert.equal(response.status, 404);
}));

test('HTTP doğrulama, kimlik, query ve depolama hatalarını eşler', () => fixture(async ({ url }) => {
  let response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '' }) });
  assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
  response = await fetch(`${url}/tasks/not-id`); assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'INVALID_ID');
  response = await fetch(`${url}/tasks?status=pending`); assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'INVALID_QUERY');
}));

test('beş CRUD endpointi desteklenmeyen query parametresini reddeder ve veriyi değiştirmez', () => fixture(async ({ url, file }) => {
  const before = await readFile(file, 'utf8');
  const requests = [
    [`${url}/tasks?x=1`, { method: 'GET' }],
    [`${url}/tasks?x=1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }],
    [`${url}/tasks/not-id?x=1`, { method: 'GET' }],
    [`${url}/tasks/not-id?x=1`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'x' }) }],
    [`${url}/tasks/not-id?x=1`, { method: 'DELETE' }],
  ];
  for (const [target, options] of requests) { const response = await fetch(target, options); assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'INVALID_QUERY'); }
  assert.equal(await readFile(file, 'utf8'), before);
}));

test('kontrollü mutasyon depolama hatası 500 döner ve hedef dosyayı korur', () => fixture(async ({ url, file }) => {
  const before = await readFile(file, 'utf8');
  const response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 500); const result = await response.json();
  assert.equal(result.error.code, 'INTERNAL_ERROR'); assert.equal(result.error.message.includes('secret'), false);
  assert.equal(await readFile(file, 'utf8'), before);
}, { rename: async () => { throw Object.assign(new Error('secret path'), { code: 'EIO' }); } }));

test('beklenmeyen service değeri güvenli 500 yanıtına çevrilir', () => fixture(async ({ url }) => {
  const response = await fetch(`${url}/tasks`); assert.equal(response.status, 500);
  const text = await response.text(); assert.equal(text.includes('private detail'), false); assert.deepEqual(JSON.parse(text).error, { code: 'INTERNAL_ERROR', message: 'İşlem sırasında bir sunucu hatası oluştu.' });
}, undefined, () => ({ readTasks: async () => { throw 'private detail'; } }))); 
