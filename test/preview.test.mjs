import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previewRoute } from '../preview/routes.mjs';
import { auditStates, publicAuditRoutes } from '../preview/design-audit.mjs';
import { horizonRoutes, canonicalHorizons } from '../preview/horizons.mjs';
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
  assert.match(home.headers.get('content-security-policy'), /form-action 'self'/);
  assert.equal(home.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await home.text();
  assert.match(html, /id="glass-canvas"/);
  assert.match(html, /id="bg-fallback"[^>]*><img src="\/assets\/hand-mask\.png"/);
  assert.match(html, /class="noise-pill-btn explore-tab" href="#career"/);
  assert.match(html, /<form class="inline-form" method="get" action="\/#resume"/);
  assert.doesNotMatch(html, /method="post"|You're on the list/);
  const foundations = await (await get('/foundations.html')).text();
  assert.match(foundations, /href="\/ventures"><span>Horizons/);
  assert.match(foundations, /Signup is unavailable in this preview/);
  assert.doesNotMatch(foundations, /<form|#horizons/);
  for (const name of ['career', 'astrology', 'learning-and-business']) {
    assert.ok(html.includes(`href="${horizonRoutes.get('/ventures/' + name).path}"`));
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
    if (!['/', '/index.html', '/foundations.html'].includes(path) && !horizonRoutes.has(path) && !canonicalHorizons.has(path)) {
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
  assert.deepEqual([...directory.matchAll(/href="(\/(?:career|astrology|learning))"/g)].map((match) => match[1]), ['/career', '/astrology', '/learning']);

  for (const path of approved) {
    const landing = await (await get(path)).text();
    assert.equal(hero(landing), hero(home), path);
    for (const asset of ['/assets/hand-mask.png', '/js/home.js', '/js/motion.js', '/css/hand.css']) {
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
  assert.match(learning, /href="\/learning\/workspace"/);
  assert.match(await (await get('/engineering')).text(), /Founder vision alignment/);
});

test('Order 004 workspaces support the approved synthetic journeys and reject live writes', async (t) => {
  const get = await start(t, previewRoute);
  const home = await (await get('/')).text();
  assert.match(home, /href="\/sign-in"><span[^>]*><\/span><span>Login/);
  for (const area of ['career', 'astrology', 'learning']) {
    const landing = await (await get('/' + area)).text();
    assert.match(landing, /id="glass-canvas"/);
    assert.ok(landing.includes('href="/' + area + '/workspace"'));
  }
  const career = await (await get('/career/workspace?profile=operations&role=analyst&jobs=verified&lang=hi')).text();
  assert.match(career, /Create a documented practice example for sql/);
  assert.match(career, /Produced weekly operations reports/);
  assert.match(career, /No verified jobs to show/);
  assert.match(career, /करियर कार्यक्षेत्र/);
  assert.match(career, /data-product-demo="draft"/);
  const seed = await (await get('/career/workspace')).text();
  assert.match(seed, /Synthetic source fixtures/);
  assert.match(seed, /Official careers portal/);
  assert.match(await (await get('/career/workspace?profile=invalid')).text(), /Choose both a valid sample/);
  const chart = await (await get('/astrology/workspace?profile=london&chart=d9&period=quarter')).text();
  assert.match(chart, /D9 · Navamsa/);
  assert.match(chart, /Europe\/London/);
  assert.match(chart, /Raj Yoga and strength/);
  assert.equal((chart.match(/· (Past|Future example|Current example)<\/strong>/g) || []).length, 41);
  const report = await (await get('/astrology/report?profile=delhi')).text();
  assert.match(report, /No legal stamp value/);
  assert.match(report, /Download approved stationery PDF/);
  assert.match(report, /Asia\/Kolkata/);
  const learning = await (await get('/learning/workspace?track=business&level=practice&mode=visual&lang=hinglish')).text();
  assert.match(learning, /Learning aur business/);
  assert.match(learning, /100 − 60 = 40/);
  assert.match(learning, /<progress/);
  assert.doesNotMatch(await (await get('/learning/workspace?track=business&level=practice&mode=read')).text(), /<progress/);
  assert.match(await (await get('/learning/skills/evidence?track=skills&mode=read')).text(), /A reviewer can identify what you did/);
  assert.equal((await get('/learning/skills/unknown')).status, 404);
  assert.equal((await get('/career/workspace', { method: 'POST' })).status, 405);
});

test('verified job slot adapter accepts current official records and limits the daily list', async () => {
  const { demoJobs, verifiedJobs } = await import('../preview/product-data.mjs');
  const now = Date.parse('2026-12-20T12:00:00Z');
  const record = { employer: 'Google', role: 'Fixture role', source: 'Provider fixture', apply: 'https://careers.google.com/jobs/fixture', verifiedAt: '2026-12-20T11:00:00Z', valid: true };
  assert.deepEqual(verifiedJobs(demoJobs, now), []);
  assert.deepEqual(verifiedJobs([
    { ...record, apply: 'https://example.test/redirect' },
    { ...record, verifiedAt: '2026-12-19T11:00:00Z' },
    { ...record, verifiedAt: '2026-12-20T13:00:00Z' },
    { ...record, valid: false }
  ], now), []);
  assert.equal(verifiedJobs(Array.from({ length: 12 }, (_, index) => ({ ...record, role: 'Fixture ' + index, apply: `https://careers.google.com/jobs/fixture-${index}` })), now).length, 10);
});

test('daily job slots follow IST midnight, reject unsafe links and deduplicate tracking variants', async () => {
  const { verifiedJobs } = await import('../preview/product-data.mjs');
  const now = Date.parse('2026-12-20T19:00:00Z'); // 21 December, 00:30 IST
  const record = { employer: 'Microsoft', role: 'Fixture role', source: 'Provider fixture', apply: 'https://jobs.careers.microsoft.com/global/en/job/fixture', verifiedAt: '2026-12-20T18:45:00Z', valid: true };
  assert.deepEqual(verifiedJobs([
    { ...record, verifiedAt: '2026-12-20T18:29:59Z' },
    { ...record, apply: 'https://name:password@jobs.careers.microsoft.com/global/en/job/fixture' },
    { ...record, apply: 'https://jobs.careers.microsoft.com:8443/global/en/job/fixture' },
    { ...record, source: ' ' },
    record,
    { ...record, apply: record.apply + '?utm_source=sample#apply' }
  ], now), [record]);
});
