import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previewRoute } from '../preview/routes.mjs';
import { auditStates, publicAuditRoutes } from '../preview/design-audit.mjs';
import { horizonRoutes } from '../preview/horizons.mjs';
import { app } from '../src/server.mjs';
import { createStore } from '../src/store.mjs';

async function start(t, preview) {
  const store = createStore();
  const server = app({ store, analytics: false, localPreview: preview });
  t.after(() => new Promise((done) => {
    server.close(() => { store.close(); done(); });
    server.closeAllConnections();
  }));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return (path, options) => fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
}

test('the opt-in editorial preview exposes the original assets and the approved Horizon routes', async (t) => {
  const get = await start(t, previewRoute);
  const home = await get('/');
  assert.match(home.headers.get('content-security-policy'), /form-action 'none'/);
  assert.equal(home.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await home.text();
  assert.match(html, /id="glass-canvas"/);
  assert.match(html, /id="bg-fallback"[^>]*><img src="\/assets\/hand-mask\.png"/);
  assert.match(html, /href="\/foundations\.html"/);
  assert.doesNotMatch(html, /<form|You're on the list/);
  const foundations = await (await get('/foundations.html')).text();
  assert.match(foundations, /href="\/ventures"><span>Horizons/);
  assert.match(foundations, /Signup is unavailable in this preview/);
  assert.doesNotMatch(foundations, /<form|#horizons/);
  for (const name of ['career', 'astrology', 'learning-and-business']) {
    assert.ok(html.includes(`href="/ventures/${name}"`));
    assert.equal((await get('/ventures/' + name, { method: 'HEAD' })).status, 200);
  }
  const career = await get('/ventures/career/workspace?topic=Positioning');
  assert.match(career.headers.get('content-security-policy'), /form-action 'self'/);
  assert.match(await career.text(), /Rewrite your profile around evidence/);
  for (const [path, mime] of [
    ['/assets/tovenza-icon.svg', 'image/svg+xml'],
    ['/assets/tovenza-logo.svg', 'image/svg+xml'],
    ['/assets/hand-depth.png', 'image/png'],
    ['/assets/hand-mask.png', 'image/png'],
    ['/js/dialog.js', 'text/javascript; charset=utf-8']
  ]) {
    const response = await get(path, { method: 'HEAD' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), mime);
  }
});

test('the engineering dashboard is opt-in and preview submission requests are rejected', async (t) => {
  const get = await start(t, previewRoute);
  assert.match(await (await get('/engineering')).text(), /<h1>Engineering progress<\/h1>/);
  assert.equal((await get('/sign-in')).status, 403);
  assert.equal((await get('/register')).status, 403);
  for (const path of ['/register', '/account/profile', '/contact', '/ventures/astrology/chart']) {
    const response = await get(path, { method: 'POST', body: 'fixture=sample' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
  }
  const baseline = await start(t, null);
  assert.equal((await baseline('/engineering')).status, 404);
  assert.equal((await baseline('/foundations.html')).status, 404);
});


test('every visual audit route uses the white master or the shared editorial shell', async (t) => {
  const get = await start(t, previewRoute);
  for (const [path] of publicAuditRoutes) {
    const response = await get(path);
    const status = ['/register', '/sign-in'].includes(path) ? 403 : path === '/visual-audit-not-found' ? 404 : 200;
    assert.equal(response.status, status, path);
    const html = await response.text();
    assert.match(html, /\/css\/tokens\.css|href="css\/tokens\.css/);
    assert.match(html, /assets\/tovenza-logo\.svg/);
    if (!['/', '/index.html', '/foundations.html'].includes(path) && !horizonRoutes.has(path)) {
      assert.match(html, /href="\/css\/institution\.css"/);
      assert.doesNotMatch(html, /class="emblem"/);
    }
    if (status === 403) {
      assert.match(html, /name="email" type="email" disabled/);
      assert.match(html, /name="password" type="password" disabled/);
    }
  }
  for (const slug of Object.keys(auditStates)) {
    const response = await get('/engineering/states/' + slug);
    assert.equal(response.status, 200, slug);
    assert.match(response.headers.get('content-security-policy'), /form-action 'none'/);
    const html = await response.text();
    assert.match(html, /href="\/css\/institution\.css"/);
    assert.match(html, /Synthetic sample for the visual audit/);
    assert.doesNotMatch(html, /Something went wrong/);
  }
  assert.equal((await get('/operations', { redirect: 'manual' })).status, 303);
  assert.equal((await get('/account', { redirect: 'manual' })).status, 303);
  assert.equal((await get('/engineering/states/account', { method: 'POST' })).status, 405);

  const baseline = await start(t, null);
  assert.equal((await baseline('/engineering/states/account')).status, 404);
  const legacy = await (await baseline('/ventures')).text();
  assert.doesNotMatch(legacy, /href="\/css\/institution\.css"/);
});


test('the three approved Horizons reuse the exact homepage hero structure and isolate legacy offerings', async (t) => {
  const get = await start(t, previewRoute);
  const home = await (await get('/')).text();
  const hero = (html) => html.match(/<header class="hero">[\s\S]*?<\/header>/)?.[0]
    .replace(/<h1 class="wordmark"[^>]*>/, '<h1 class="wordmark">')
    .replace(/(<p class="tagline">)[^<]*/, '$1')
    .replace(/(<a class="noise-pill-btn explore-tab")[^>]+>/, '$1>');
  const approved = ['/ventures/career', '/ventures/astrology', '/ventures/learning-and-business'];
  assert.deepEqual([...horizonRoutes.keys()], approved);
  const directory = await (await get('/ventures')).text();
  assert.deepEqual([...directory.matchAll(/href="(\/ventures\/[a-z-]+)"/g)].map((match) => match[1]), approved);

  for (const path of approved) {
    const landing = await (await get(path)).text();
    assert.equal(hero(landing), hero(home), path);
    for (const asset of ['/assets/hand-mask.png', '/js/home.js', '/js/motion.js', '/effects.js']) {
      assert.ok(landing.includes(asset), path + ' ' + asset);
    }
    assert.match(landing, /id="glass-canvas"/);
    assert.equal((landing.match(/class="section"/g) || []).length, 3);
  }
  for (const path of ['/ventures/recruitment', '/ventures/fashion', '/ventures/fashion/collection/column-coat', '/ventures/real-estate']) {
    assert.equal((await get(path)).status, 404, path);
  }
  const { results } = await (await get('/api/search')).json();
  for (const path of approved) assert.ok(results.some(({ url }) => url === path));
  assert.ok(results.every(({ area }) => ['Institution', 'Career', 'Astrology', 'Learning & Business'].includes(area)));
  for (const path of ['/institution', '/workspace', '/privacy', '/terms', '/search', '/engineering/design']) {
    const html = await (await get(path)).text();
    assert.doesNotMatch(html, /recruitment|fashion shortlist|real estate diligence|\/ventures\/(recruitment|fashion|real-estate)/i, path);
  }
});

test('founder alignment routes visitors to available resources and truthful scope states', async (t) => {
  const get = await start(t, previewRoute);
  const career = await (await get('/ventures/career/workspace?topic=Positioning')).text();
  assert.match(career, /href="#resources">Explore career resources/);
  assert.match(career, /Rewrite your profile around evidence/);
  assert.doesNotMatch(career, /Prepare a focused interview|Sign in to continue/);
  const astrology = await (await get('/ventures/astrology/workspace')).text();
  assert.match(astrology, /href="\/ventures\/astrology\/chart">View the chart method/);
  const method = await get('/ventures/astrology/chart');
  assert.equal(method.status, 200);
  const chart = await method.text();
  assert.match(chart, /Interpretation and human review/);
  assert.match(chart, /until the local ephemeris passes its reference check/);
  assert.doesNotMatch(chart, /<input|<form|Sidereal positions/);
  const learning = await (await get('/ventures/learning-and-business')).text();
  assert.match(learning, /href="#learning-and-business"/);
  assert.match(learning, /once their scope is confirmed/);
  assert.match(await (await get('/engineering')).text(), /Founder vision alignment/);
});
