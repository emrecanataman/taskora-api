import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { createTaskService } from '../src/services/taskService.js';
import { createTaskStore } from '../src/utils/fileUtils.js';
import { TaskServiceError } from '../src/services/taskService.js';
import { AppError } from '../src/middleware/errorHandler.js';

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
  let response = await fetch(`${url}/tasks`); assert.equal(response.status, 200); assert.deepEqual(await response.json(), { data: [], meta: { total: 0 } });
  response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 201); const created = await response.json(); assert.equal(response.headers.get('location'), `/tasks/${created.id}`);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [created]);
  response = await fetch(`${url}/tasks/${created.id.toUpperCase()}`); assert.equal(response.status, 200); assert.equal((await response.json()).id, created.id);
  response = await fetch(`${url}/tasks/${created.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'completed' }) });
  assert.equal(response.status, 200); const updated = await response.json(); assert.equal(updated.status, 'completed'); assert.equal(updated.project, 'Proje');
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [updated]);
  response = await fetch(`${url}/tasks`); assert.deepEqual(await response.json(), { data: [updated], meta: { total: 1 } });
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
  let response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const created = await response.json(); const before = await readFile(file, 'utf8');
  const requests = [
    [`${url}/tasks?x=1`, { method: 'GET' }],
    [`${url}/tasks?x=1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }],
    [`${url}/tasks/${created.id}?x=1`, { method: 'GET' }],
    [`${url}/tasks/${created.id}?x=1`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'x' }) }],
    [`${url}/tasks/${created.id}?x=1`, { method: 'DELETE' }],
  ];
  for (const [target, options] of requests) { response = await fetch(target, options); assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'INVALID_QUERY'); }
  assert.equal(await readFile(file, 'utf8'), before);
}));

test('kontrollü mutasyon depolama hatası 500 döner ve hedef dosyayı korur', () => fixture(async ({ url, file }) => {
  const before = await readFile(file, 'utf8');
  const response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 500); const result = await response.json();
  assert.deepEqual(result, { error: { code: 'INTERNAL_ERROR', message: 'İşlem sırasında bir sunucu hatası oluştu.' } });
  assert.equal(await readFile(file, 'utf8'), before);
}, { rename: async () => { throw Object.assign(new Error('secret path'), { code: 'EIO' }); } }));

test('beklenmeyen service değerleri gerçekten getAllTasks üzerinden güvenli 500 döner', async () => {
  const values = [new Error('private error'), 'private string', null, undefined, 'route', 'router', { code: 'constructor' }, { code: 'toString' }, new TaskServiceError('UNKNOWN', 'private service'), new AppError('UNKNOWN_APP', 418, 'private app')];
  for (const value of values) {
    let calls = 0;
    await fixture(async ({ url }) => {
      const response = await fetch(`${url}/tasks`); const payload = await response.json();
      assert.equal(calls, 1); assert.equal(response.status, 500);
      assert.deepEqual(payload, { error: { code: 'INTERNAL_ERROR', message: 'İşlem sırasında bir sunucu hatası oluştu.' } });
    }, undefined, () => ({ getAllTasks: async () => { calls += 1; throw value; } }));
  }
});

test('merkezi hata middleware JSON, medya, boyut ve route hatalarını eşler', () => fixture(async ({ url }) => {
  let response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'INVALID_JSON');
  response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' });
  assert.equal(response.status, 415); assert.equal((await response.json()).error.code, 'UNSUPPORTED_MEDIA_TYPE');
  response = await fetch(`${url}/tasks/550e8400-e29b-41d4-a716-446655440000`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'x'.repeat(110000) }) });
  assert.equal(response.status, 413); assert.equal((await response.json()).error.code, 'PAYLOAD_TOO_LARGE');
  response = await fetch(`${url}/missing`); assert.equal(response.status, 404); assert.equal((await response.json()).error.code, 'ROUTE_NOT_FOUND');
  response = await fetch(`${url}/tasks`, { method: 'PUT' }); assert.equal(response.status, 404); assert.equal((await response.json()).error.code, 'ROUTE_NOT_FOUND');
}));

test('tanımsız mutation rotalarında medya ve JSON ayrıştırma 404 olarak kalır', () => fixture(async ({ url }) => {
  let response = await fetch(`${url}/unknown`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' });
  assert.equal(response.status, 404); assert.equal((await response.json()).error.code, 'ROUTE_NOT_FOUND');
  response = await fetch(`${url}/unknown`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{bad' });
  assert.equal(response.status, 404); assert.equal((await response.json()).error.code, 'ROUTE_NOT_FOUND');
}));

test('desteklenmeyen charset 415 ve geçersiz PATCH veriyi korur', () => fixture(async ({ url, file }) => {
  let response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json; charset=bogus' }, body: '{}' });
  assert.equal(response.status, 415); assert.equal((await response.json()).error.code, 'UNSUPPORTED_MEDIA_TYPE');
  response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const created = await response.json(); const before = await readFile(file, 'utf8');
  response = await fetch(`${url}/tasks/${created.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'invalid' }) });
  assert.equal(response.status, 400); assert.equal((await response.json()).error.code, 'VALIDATION_ERROR'); assert.equal(await readFile(file, 'utf8'), before);
}));

test('router gerçek slash/case yollarını ve geçersiz PATCH kimliğini işler', () => fixture(async ({ url }) => {
  let response = await fetch(`${url}/tasks/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 201);
  response = await fetch(`${url}/TASKS`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 201); const task = await response.json();
  response = await fetch(`${url}/tasks/${task.id}/`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Güncel' }) });
  assert.equal(response.status, 200);
  response = await fetch(`${url}/tasks/not-id`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'x' }) });
  assert.equal(response.status, 400); assert.deepEqual(await response.json(), { error: { code: 'INVALID_ID', message: 'Görev kimliği geçerli bir UUID v4 olmalıdır.' } });
}));

test('JSON content encoding hatası 415 döner', () => fixture(async ({ url }) => {
  const response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', 'content-encoding': 'bogus' }, body: JSON.stringify(body) });
  assert.equal(response.status, 415); assert.deepEqual(await response.json(), { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Content-Type application/json olmalıdır.' } });
}));
