import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { test } from 'node:test';
import { app } from '../src/server.mjs';
import { createStore } from '../src/store.mjs';
import { passwordHash, token, tokenHash } from '../src/security.mjs';
import { previewRoute } from '../preview/routes.mjs';

async function listen(store) {
  const server = app({ store, analytics: false, localPreview: previewRoute, localAccounts: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const call = (path, { cookie, payload, headers } = {}) => fetch(origin + path, {
    redirect: 'manual',
    headers: { ...(cookie ? { cookie } : {}), ...(payload ? { origin } : {}), ...headers },
    ...(payload ? { method: 'POST', body: new URLSearchParams(payload) } : {})
  });
  const stop = () => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  return { call, stop };
}

test('local candidate proves synthetic sign-in, ownership, expiry, restart, backup and deletion', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tovenza-candidate-'));
  const file = join(dir, 'candidate.sqlite');
  let store = createStore(file);
  let instance;
  const password = 'a dedicated synthetic password';
  try {
    const credential = await passwordHash(password);
    const owner = store.register({ email: 'owner@example.test', credential, name: 'Sample owner' });
    store.register({ email: 'second@example.test', credential, name: 'Second sample' });
    instance = await listen(store);
    const { call } = instance;
    assert.equal((await call('/account/export')).status, 303);
    assert.equal((await call('/account/samples', { payload: { kind: 'career' } })).status, 303);
    assert.equal((await call('/register')).status, 403);
    assert.equal((await call('/register', { payload: { email: 'third@example.test' } })).status, 405);
    const signIn = await call('/sign-in', { payload: { email: 'owner@example.test', password } });
    assert.equal(signIn.status, 303);
    const header = signIn.headers.get('set-cookie');
    assert.match(header, /HttpOnly; SameSite=Strict/);
    const cookie = header.split(';')[0];
    const second = (await call('/sign-in', { payload: { email: 'second@example.test', password } })).headers.get('set-cookie').split(';')[0];
    const form = { kind: 'career', profile: 'operations', role: 'analyst', consent: 'yes' };
    assert.equal((await call('/account/samples', { cookie, payload: form, headers: { origin: 'https://example.test' } })).status, 403);
    assert.equal((await call('/account/samples', { cookie, payload: { ...form, consent: '' } })).status, 400);
    assert.equal((await call('/account/samples', { cookie, payload: { ...form, role: 'unapproved' } })).status, 400);
    assert.equal((await call('/account/samples', { cookie, payload: { kind: 'draft', state: 'review', consent: 'yes' } })).status, 409);
    for (const payload of [form, { kind: 'draft', state: 'draft' }, { kind: 'draft', state: 'review' },
      { kind: 'astrology', profile: 'delhi' }, { kind: 'report', profile: 'delhi', chart: 'd9' },
      { kind: 'learning', track: 'business', level: 'practice' }]) {
      assert.equal((await call('/account/samples', { cookie, payload: { ...payload, consent: 'yes' } })).status, 303);
    }
    assert.equal((await (await call('/account/export', { cookie: second })).json()).records.length, 0);
    const expired = token();
    store.startSession(owner, tokenHash(expired), Date.now() - 10);
    assert.equal((await call('/account/export', { cookie: `tovenza_session=${expired}` })).status, 303);
    await instance.stop();
    instance = null;
    store.close();
    const source = new DatabaseSync(file, { readOnly: true });
    const backupPath = join(dir, 'backup.sqlite');
    try { await backup(source, backupPath); } finally { source.close(); }
    const restored = createStore(backupPath);
    try { assert.equal(restored.demoRecords(owner).length, 5); } finally { restored.close(); }
    store = createStore(file);
    instance = await listen(store);
    assert.equal((await (await instance.call('/account/export', { cookie })).json()).records.length, 5);
    assert.equal((await instance.call('/account/samples/delete', { cookie, payload: { confirm: 'yes' } })).status, 303);
    assert.equal((await (await instance.call('/account/export', { cookie })).json()).records.length, 0);
    assert.equal((await instance.call('/sign-out', { cookie, payload: {} })).status, 303);
    assert.equal((await instance.call('/account/export', { cookie })).status, 303);
    for (const route of ['/ventures/recruitment', '/ventures/fashion', '/ventures/real-estate']) {
      assert.equal((await instance.call(route)).status, 404);
    }
  } finally {
    if (instance) await instance.stop();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
