import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer, request } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { createHandler } from '../api/index.mjs';

const origin = 'https://tovenza.in';

async function start(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return function send(path, { fields, cookie, source = origin } = {}) {
    const body = fields ? new URLSearchParams(fields).toString() : '';
    const headers = { host: 'tovenza.in', ...(cookie ? { cookie } : {}) };
    if (fields) Object.assign(headers, { origin: source, 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(body) });
    return new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port: server.address().port, path, method: fields ? 'POST' : 'GET', headers }, async (res) => {
        try {
          const parts = [];
          for await (const part of res) parts.push(part);
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) });
        } catch (error) { reject(error); }
      });
      req.on('error', reject);
      req.end(body);
    });
  };
}

test('Vercel serves the editorial Horizons, rejects public signup and preserves the approved Hindi PDF', async (t) => {
  const send = await start(t, createHandler({}));
  for (const path of ['/', '/career', '/astrology', '/learning', '/foundations.html', '/assets/hand-mask.png', '/js/motion.js', '/style.css']) {
    assert.equal((await send(path)).status, 200, path);
  }
  const home = (await send('/')).body.toString();
  assert.equal((home.match(/class="horizon-summary"/g) || []).length, 3);
  for (const copy of ['Compare your skills', 'Explore illustrative birth charts', 'Try a guided skill pathway']) {
    assert.ok(home.includes(copy), copy);
  }
  assert.match(home, /explore-tab" href="#career"/);
  assert.match(home, /id="career"[^>]*>[\s\S]*?Resume gap and next-role analyzer[\s\S]*?Daily job source slots[\s\S]*?LinkedIn draft approval queue/);
  assert.match(home, /data-resume-analysis hidden/);
  assert.match(home, /mailto:support.tovenza@gmail.com/);
  assert.match(home, /class="press-cursor"/);
  assert.match(home, /class="story-progress"/);
  assert.match(home, /Ready to explore\?/);
  assert.match(home, /\/css\/continuity\.css/);
  for (const path of ['/js/career-resume.js', '/js/career-pdf.mjs', '/js/career-pdf-worker.mjs', '/js/career-zip.js']) {
    const asset = await send(path);
    assert.equal(asset.status, 200, path);
    assert.match(asset.headers['content-type'], /javascript/);
  }
  const catalog = JSON.parse((await send('/career/languages.json')).body.toString());
  assert.ok(catalog.length > 7800);
  assert.ok(catalog.some(([code]) => code === 'ar'));
  assert.match(home, /data-hand-mode="hero"/);
  assert.equal((home.match(/class="inline-horizon-workspace"/g) || []).length, 3);
  assert.match(home, /Synthetic DOB profile and D1\/D9 summary/);
  assert.match(home, /Career-linked sample timing windows/);
  assert.match(home, /data-report-queue/);
  assert.match(home, /data-learning-practice/);
  const inline = (await send('/?profile=operations&role=analyst&astrology_profile=london&astrology_chart=d9&astrology_period=quarter&learning_track=business&learning_mode=read')).body.toString();
  for (const copy of ['Resume analysis', 'London demonstration', 'D9 · Navamsa', 'Quick practice and local progress queue', 'before fixed costs?']) {
    assert.ok(inline.includes(copy), copy);
  }
  assert.match(inline, /name="astrology_profile"/);
  assert.match(inline, /name="learning_mode"/);
  for (const [path, copy] of [
    ['/contact', 'mailto:support.tovenza@gmail.com'],
    ['/search?q=career', 'href="/ventures/career"'],
    ['/privacy', 'Supabase processes invited-account credentials'],
    ['/terms', 'Sample charts and reports are illustrative']
  ]) {
    const response = await send(path);
    assert.equal(response.status, 200, path);
    assert.ok(response.body.toString().includes(copy), path);
  }
  const institutionImage = await send('/media/institution.jpg');
  assert.equal(institutionImage.status, 200);
  assert.equal(institutionImage.headers['content-type'], 'image/jpeg');
  assert.equal(institutionImage.body.readUInt16BE(0), 0xffd8);
  assert.equal((await send('/register')).status, 404);
  assert.equal((await send('/register', { fields: { email: 'synthetic@example.com' } })).status, 404);
  assert.equal((await send('/auth/v1/signup', { fields: {} })).status, 404);
  assert.equal((await send('/engineering')).status, 404);
  assert.equal((await send('/account')).headers.location, '/sign-in');
  assert.match((await send('/sign-in')).body.toString(), /Synthetic demonstration.*Public registration is disabled/);
  for (const path of ['/career/workspace', '/astrology/workspace', '/learning/workspace']) {
    const workspace = (await send(path)).body.toString();
    assert.match(workspace, /Synthetic demonstration/);
    assert.match(workspace, /data-hand-mode="ambient"/);
    assert.match(workspace, /id="glass-canvas"/);
  }
  const pdf = await send('/astrology/report.pdf?lang=hi');
  assert.equal(pdf.status, 200);
  assert.equal((await PDFDocument.load(pdf.body)).getPageCount(), 3);
});

test('Vercel rejects sign-in unless hosted signup is verified disabled', async (t) => {
  const env = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture', SUPABASE_SECRET_KEY: 'sb_secret_fixture' };
  const send = await start(t, createHandler(env, async (url, options) => {
    assert.equal(url.pathname, '/auth/v1/settings');
    assert.equal(options.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY);
    return Response.json({ disable_signup: false });
  }));
  assert.equal((await send('/sign-in', { fields: {}, source: 'https://other.example' })).status, 403);
  assert.equal((await send('/sign-in', { fields: {} })).status, 503);
});

test('Vercel invite-only accounts isolate live Supabase sample records', { skip: process.env.TOVENZA_TEST_LIVE !== '1' }, async (t) => {
  const url = new URL(process.env.SUPABASE_URL);
  assert.ok(url.origin === 'https://awblfqlogfdyfzuxpbma.supabase.co' && !url.username && !url.password, 'Expected the approved Supabase project');
  const send = await start(t, createHandler());
  const ids = [];
  async function admin(path, method, value) {
    return fetch(new URL('/auth/v1/admin/users' + path, url.origin), {
      method, redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { apikey: process.env.SUPABASE_SECRET_KEY, 'content-type': 'application/json' },
      body: value ? JSON.stringify(value) : undefined
    });
  }
  async function create() {
    const email = 'order007b-' + randomUUID() + '@example.com';
    const password = randomUUID() + 'Aa9!';
    const created = await admin('', 'POST', { email, password, email_confirm: true });
    assert.ok(created.ok, 'Synthetic user provisioning failed');
    const { id } = await created.json();
    assert.ok(id, 'Synthetic user missing ID');
    ids.push(id);
    const result = await send('/sign-in', { fields: { email, password } });
    assert.equal(result.status, 303);
    const [header] = result.headers['set-cookie'] || [];
    assert.ok(header?.includes('; Secure; HttpOnly;'), 'Secure session cookie missing');
    return header.split(';')[0];
  }
  async function records(cookie) {
    const result = await send('/account/export', { cookie });
    assert.equal(result.status, 200);
    return JSON.parse(result.body).records.map(row => row.payload);
  }
  async function save(cookie, profile) {
    const result = await send('/account/samples', { cookie, fields: { kind: 'career', profile, role: 'analyst', consent: 'yes' } });
    assert.equal(result.status, 303);
    assert.equal(result.headers.location, '/account');
  }
  try {
    const a = await create();
    const b = await create();
    await save(a, 'operations');
    await save(b, 'analytics');
    assert.equal((await send('/account', { cookie: a })).status, 200);
    assert.deepEqual(await records(a), [{ profile: 'operations', role: 'analyst' }]);
    assert.deepEqual(await records(b), [{ profile: 'analytics', role: 'analyst' }]);
    assert.equal((await send('/account/samples/delete', { cookie: a, fields: { confirm: 'yes' } })).status, 303);
    assert.deepEqual(await records(a), []);
    assert.deepEqual(await records(b), [{ profile: 'analytics', role: 'analyst' }]);
    assert.equal((await send('/account/samples/delete', { cookie: b, fields: { confirm: 'yes' } })).status, 303);
    assert.deepEqual(await records(b), []);
    for (const cookie of [a, b]) assert.equal((await send('/sign-out', { cookie, fields: {} })).status, 303);
  } finally {
    const cleanup = await Promise.allSettled(ids.map(id => admin('/' + id, 'DELETE')));
    assert.ok(cleanup.every(result => result.status === 'fulfilled' && result.value.ok), 'Synthetic fixture cleanup failed');
  }
});
