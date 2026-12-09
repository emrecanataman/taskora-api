import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, readdir, rm, open as fsOpen, rename as fsRename, unlink as fsUnlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createTaskStore } from '../src/utils/fileUtils.js';

function task(overrides = {}) {
  return {
    id: randomUUID(), title: 'İş', description: '', project: 'Proje', assignee: '',
    status: 'pending', priority: 'medium',
    createdAt: '2026-12-09T10:00:00.000Z', updatedAt: '2026-12-09T10:00:00.000Z',
    ...overrides,
  };
}

async function fixture(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'task-store-'));
  const file = join(dir, 'tasks.json');
  try { return await fn({ dir, file, store: createTaskStore(file) }); }
  finally { await rm(dir, { recursive: true, force: true }); }
}

test('boş ve Türkçe kayıt okunur; mutasyon sonucu kalıcı yazımdan sonra döner', () => fixture(async ({ file, store }) => {
  await writeFile(file, '[]\n');
  assert.deepEqual(await store.readTasks(), []);
  const record = task({ title: 'İş planı', description: 'Türkçe açıklama' });
  const result = await store.mutateTasks((tasks) => { tasks.push(record); return record.id; });
  assert.equal(result, record.id);
  assert.deepEqual(await store.readTasks(), [record]);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), [record]);
}));

test('eksik dosya ve bozuk JSON hata verir; dosya sıfırlanmaz', () => fixture(async ({ file, store }) => {
  await assert.rejects(store.readTasks(), { code: 'ENOENT' });
  await writeFile(file, '{bad');
  await assert.rejects(store.readTasks(), SyntaxError);
  assert.equal(await readFile(file, 'utf8'), '{bad');
}));

test('bozuk kayıtlar, tipler, kimlikler ve tarihler reddedilir', () => fixture(async ({ file, store }) => {
  const base = task();
  const invalid = [
    {}, null, [null], [{ ...base, title: undefined }], [{ ...base, extra: 'x' }],
    [task({ id: 'invalid' })], [base, base], [base, task({ id: base.id.toUpperCase() })],
    [task({ status: 'waiting' })], [task({ priority: 'urgent' })],
    [task({ createdAt: '2026-02-30T10:00:00.000Z' })],
    [task({ updatedAt: '2026-12-08T10:00:00.000Z' })],
    [task({ title: 3 })], [task({ title: 'x'.repeat(201) })],
    [task({ description: 'x'.repeat(5001) })], [task({ project: ' '.repeat(2) })],
    [task({ assignee: 'x'.repeat(101) })],
  ];
  for (const value of invalid) {
    const text = JSON.stringify(value);
    await writeFile(file, text);
    await assert.rejects(store.readTasks(), Error, text);
    assert.equal(await readFile(file, 'utf8'), text);
  }
}));

test('geçersiz mutasyon eski veriyi korur ve kuyruk sonraki işlemde çalışır', () => fixture(async ({ file, store }) => {
  await writeFile(file, '[]');
  await assert.rejects(store.mutateTasks((tasks) => tasks.push(task({ status: 'invalid' }))));
  assert.deepEqual(await store.readTasks(), []);
  await assert.rejects(store.mutateTasks(() => { throw new Error('bilinçli hata'); }), /bilinçli hata/);
  const record = task();
  await store.mutateTasks((tasks) => { tasks.push(record); });
  assert.deepEqual(await store.readTasks(), [record]);
}));

test('20 eşzamanlı mutasyonda kayıt kaybı veya kimlik tekrarı olmaz', () => fixture(async ({ file, store }) => {
  await writeFile(file, '[]');
  const records = Array.from({ length: 20 }, () => task());
  await Promise.all(records.map((record) => store.mutateTasks((tasks) => { tasks.push(record); return record.id; })));
  const saved = await store.readTasks();
  assert.equal(saved.length, 20);
  assert.deepEqual(new Set(saved.map((record) => record.id)), new Set(records.map((record) => record.id)));
  assert.equal(JSON.parse(await readFile(file, 'utf8')).length, 20);
}));

test('okuma hatasında callback ve geçici dosya aşamasına ulaşılmaz', () => fixture(async ({ dir, file }) => {
  let callbackCalled = false;
  const store = createTaskStore(file);
  await assert.rejects(store.mutateTasks(() => { callbackCalled = true; }));
  assert.equal(callbackCalled, false);
  await writeFile(file, '[]');
  await store.mutateTasks((tasks) => tasks.push(task()));
  assert.equal((await store.readTasks()).length, 1);
  assert.deepEqual(await readdir(dir), ['tasks.json']);
}));

test('simüle geçici yazma hatası callback sonrası hedefi korur ve kuyruğu sürdürür', () => fixture(async ({ file }) => {
  await writeFile(file, '[]');
  let callbackCalled = false;
  let closeCalled = false;
  let unlinkCalled = false;
  let firstOpen = true;
  const store = createTaskStore(file, {
    open: async (...args) => {
      if (!firstOpen) return fsOpen(...args);
      firstOpen = false;
      return {
        async writeFile() { throw Object.assign(new Error('yazma hatası'), { code: 'EWRITE' }); },
        async close() { closeCalled = true; },
      };
    },
    unlink: async (...args) => { unlinkCalled = true; return fsUnlink(...args); },
  });
  await assert.rejects(store.mutateTasks((tasks) => { callbackCalled = true; tasks.push(task()); }), { code: 'EWRITE' });
  assert.equal(callbackCalled, true);
  assert.equal(closeCalled, true);
  assert.equal(unlinkCalled, true);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), []);
  await store.mutateTasks((tasks) => tasks.push(task()));
  assert.equal((await store.readTasks()).length, 1);
}));

test('simüle rename hatası gerçek geçici dosyayı temizler ve hedefi korur', () => fixture(async ({ dir, file }) => {
  await writeFile(file, '[]');
  let callbackCalled = false;
  let renameCalled = false;
  let firstRename = true;
  const store = createTaskStore(file, {
    rename: async (...args) => {
      renameCalled = true;
      if (firstRename) {
        firstRename = false;
        throw Object.assign(new Error('rename hatası'), { code: 'ERENAME' });
      }
      return fsRename(...args);
    },
  });
  await assert.rejects(store.mutateTasks((tasks) => { callbackCalled = true; tasks.push(task()); }), { code: 'ERENAME' });
  assert.equal(callbackCalled, true);
  assert.equal(renameCalled, true);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), []);
  assert.deepEqual(await readdir(dir), ['tasks.json']);
  await store.mutateTasks((tasks) => tasks.push(task()));
  assert.equal((await store.readTasks()).length, 1);
}));

test('EEXIST sonrası başka geçici dosya silinmez', () => fixture(async ({ file }) => {
  await writeFile(file, '[]');
  let unlinkCalled = false;
  const store = createTaskStore(file, {
    open: async () => { throw Object.assign(new Error('dosya zaten var'), { code: 'EEXIST' }); },
    unlink: async () => { unlinkCalled = true; },
  });
  await assert.rejects(store.mutateTasks((tasks) => tasks.push(task())), { code: 'EEXIST' });
  assert.equal(unlinkCalled, false);
}));
