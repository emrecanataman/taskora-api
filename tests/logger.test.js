import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createLogger } from '../src/middleware/logger.js';
import { createApp } from '../src/app.js';
import { createTaskService } from '../src/services/taskService.js';
import { createTaskStore } from '../src/utils/fileUtils.js';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('logger doğru yöntemi/pathi bir kez kaydeder ve next çağırır', () => {
  const messages = []; let nextCalled = false;
  createLogger((message) => messages.push(message))({ method: 'GET', originalUrl: '/tasks/abc?secret=value\n' }, {}, () => { nextCalled = true; });
  assert.equal(nextCalled, true); assert.equal(messages.length, 1);
  assert.match(messages[0], /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] GET \/tasks\/abc$/);
  assert.equal(messages[0].includes('secret'), false); assert.equal(messages[0].includes('value'), false);
  const control = []; createLogger((message) => control.push(message))({ method: 'GET', originalUrl: '/tasks/\nsecret?x=1' }, {}, () => {});
  assert.equal(control[0].includes('\\x0a'), true); assert.equal(control[0].includes('\n'), false);
});

test('gerçek HTTP başarılı, hatalı, tanımsız ve bozuk JSON isteklerini loglar', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'logger-http-')); const file = join(directory, 'tasks.json');
  await writeFile(file, '[]\n'); const messages = [];
  const app = createApp(createTaskService(createTaskStore(file)), { requestLogger: createLogger((message) => messages.push(message)) });
  const server = createServer(app); await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    let response = await fetch(`${url}/tasks`); assert.equal(response.status, 200);
    response = await fetch(`${url}/tasks/not-a-uuid`); assert.equal(response.status, 400);
    response = await fetch(`${url}/unknown`); assert.equal(response.status, 404);
    response = await fetch(`${url}/tasks`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer secret', cookie: 'token=secret' }, body: '{bad' }); assert.equal(response.status, 400);
    assert.equal(messages.length, 4); assert.equal(messages.filter((message) => message.includes('Bearer') || message.includes('secret') || message.includes('bad')).length, 0);
    assert.ok(messages.every((message) => /^\[\d{4}-\d{2}-\d{2}T/.test(message)));
    assert.deepEqual(messages.map((message) => message.replace(/^.*?\] /, '')), ['GET /tasks', 'GET /tasks/not-a-uuid', 'GET /unknown', 'POST /tasks']);
  } finally { await new Promise((resolve) => server.close(resolve)); await rm(directory, { recursive: true, force: true }); }
});
