import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { horizons, search } from '../src/content.mjs';
import { birthInputs, chartFromOutput, connectEphemeris, exampleChart } from '../src/ephemeris.mjs';
import { localNext, rateLimits, token, tokenHash } from '../src/security.mjs';
import { app } from '../src/server.mjs';
import { sampleRibbon } from '../public/scroll-story.mjs';
import { createStore } from '../src/store.mjs';

const secret = 'unique qa fixture password';
const home = new URL('../public/', import.meta.url);

async function harness(t, config = {}) {
  const store = createStore();
  const server = app({ store, ...config });
  t.after(() => new Promise((done) => {
    server.close(() => { store.close(); done(); });
    server.closeAllConnections();
  }));
  await new Promise((ready, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', ready);
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const get = (path, cookie, headers = {}) => fetch(origin + path, {
    redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...headers }
  });
  const post = (path, data, cookie, overrides = {}) => fetch(origin + path, {
    method: 'POST',
    redirect: 'manual',
    headers: { origin: config.canonicalOrigin || origin, ...(cookie ? { cookie } : {}), ...overrides },
    body: new URLSearchParams(data)
  });
  async function register(email, next = '/account', name = 'Sample account') {
    const result = await post('/register', { email, password: secret, name, next });
    assert.equal(result.status, 303);
    return { target: result.headers.get('location'), cookie: cookieFrom(result), result };
  }
  return { store, get, post, register, origin };
}

function cookieFrom(response) {
  return response.headers.get('set-cookie')?.split(';')[0];
}

test('input helpers implement bounded search, redirect destinations and fixed-window limits', () => {
  assert.deepEqual(horizons.map((item) => item.slug), ['recruitment', 'career', 'astrology', 'fashion', 'real-estate']);
  assert.equal(search('WOOL').some((item) => item.name === 'The Column Coat'), true);
  assert.deepEqual(search('career', 'Fashion'), []);
  assert.equal(localNext('/ventures/career#enquiry'), '/ventures/career#enquiry');
  assert.equal(localNext('//example.test/'), '/account');
  assert.equal(localNext('/operations'), '/account');
  const allow = rateLimits(100);
  assert.equal(allow('account', 2, 100), true);
  assert.equal(allow('account', 2, 101), true);
  assert.equal(allow('account', 2, 102), false);
  assert.equal(allow('account', 2, 200), true);
  const capped = rateLimits(100);
  for (let i = 0; i < 10_005; i += 1) assert.equal(capped('ip-' + i, 1, 500), true);
  assert.equal(capped('fresh-ip', 1, 500), true);
  assert.equal(tokenHash(token()).length, 64);
});

test('a real SQLite database retains records and transactionally produces one notification per event', () => {
  const directory = mkdtempSync(join(tmpdir(), 'tovenza-'));
  try {
    const file = join(directory, 'test.sqlite');
    const first = createStore(file);
    const owner = first.register({ email: 'first@example.test', name: 'First', credential: 'fixture' });
    const second = createStore(file);
    try {
      const payload = { domain: 'career', category: 'career-guidance', key: randomUUID(), detail: 'Example guidance request.' };
      const id = first.submit(owner, payload);
      assert.equal(second.submit(owner, payload), id);
      assert.equal(second.ownedBy(id, 'other-user'), undefined);
      assert.equal(second.deliver(), 1);
      assert.equal(first.deliver(), 0);
      assert.equal(first.notifications(owner).length, 1);
      assert.deepEqual(first.outboxCounts().map(({ state, total }) => [state, total]), [['done', 1]]);
    } finally {
      second.close();
      first.close();
    }
    const reopened = createStore(file);
    try { assert.equal(reopened.accountEnquiries(owner).length, 1); } finally { reopened.close(); }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('the visitor route and all five working horizons expose working destination links', async (t) => {
  const { get } = await harness(t);
  const landing = await get('/');
  assert.equal(landing.status, 200);
  assert.equal(landing.headers.get('content-type'), 'text/html; charset=utf-8');
  const homeHtml = await landing.text();
  assert.match(homeHtml, /TOVENZA — The Atelier/);
  assert.match(homeHtml, /id="mist-canvas"/);
  assert.match(homeHtml, /src="\/hand-sharp\.jpg"/);
  assert.match(homeHtml, /src="\/hand-mist\.jpg"/);
  assert.match(homeHtml, /class="nav-pill" href="\/institution">Institution<\/a>/);
  assert.match(homeHtml, /class="nav-pill" href="\/sign-in">Sign In<\/a>/);
  assert.match(homeHtml, /cta: "Enter Recruitment",\s*href: "\/ventures\/recruitment"/);
  assert.equal((await get('/hand-mist.jpg')).status, 200);
  assert.equal((await get('/hand-sharp.jpg')).status, 200);
  const institution = await (await get('/institution')).text();
  assert.match(institution, /data-meridian data-chapter="origin"/);
  for (const station of ['origin', 'order', 'prosperity', 'continuum']) {
    assert.match(institution, new RegExp('id="' + station + '"'));
    assert.ok(institution.includes('href="#' + station + '"'));
  }
  assert.match(institution, /id="in-practice"/);
  assert.match(institution, /href="\/workspace"><strong>Workspace scope/);
  const ventures = await (await get('/ventures')).text();
  assert.equal((ventures.match(/class="venture-row"/g) || []).length, 5);
  assert.match(ventures, /data-venture-art data-variant="recruitment"/);
  for (const item of horizons) {
    const path = '/ventures/' + item.slug;
    assert.ok(ventures.includes('href="' + path + '"'));
    const result = await get(path);
    assert.equal(result.status, 200);
    const horizon = await result.text();
    assert.ok(horizon.includes(item.headline));
    assert.ok(horizon.includes('data-horizon-cover="' + item.slug + '"'));
    assert.equal((await get('/media/' + item.slug + '.jpg')).status, 200);
  }
  assert.equal((await get('/ventures/hospitality')).status, 404);
  assert.equal((await get('/missing')).status, 404);
  assert.equal((await get('/style.css')).headers.get('content-type'), 'text/css; charset=utf-8');
  const motion = await get('/motion.mjs');
  assert.equal(motion.status, 200);
  assert.equal(motion.headers.get('cache-control'), 'public, no-cache');
  assert.equal((await get('/scroll-story.mjs')).status, 200);
  assert.equal((await get('/story.css')).headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal((await get('/media/story/institution.jpg')).status, 200);
});

test('the ribbon can be scrubbed in both directions without gaps or flipped normals', () => {
  const samples = sampleRibbon([[70, 0], [108, 104], [44, 178], [88, 300]], 10);
  assert.deepEqual([samples[0].x, samples[0].y], [70, 0]);
  assert.deepEqual([samples.at(-1).x, samples.at(-1).y], [88, 300]);
  for (const [index, point] of samples.entries()) {
    assert.ok(Number.isFinite(point.x) && point.nx > 0);
    assert.ok(Math.abs(Math.hypot(point.nx, point.ny) - 1) < 1e-9);
    if (index) assert.ok(point.y > samples[index - 1].y && point.y - samples[index - 1].y <= 10);
  }
});

test('public and client-side feature routes have functional server filters, detail pages and empty states', async (t) => {
  const { get } = await harness(t);
  const results = await (await get('/api/search?q=profile&area=Career')).json();
  assert.ok(results.results.some((item) => item.name === 'Rewrite your profile around evidence'));
  const filtered = await (await get('/ventures/career?topic=Positioning')).text();
  assert.match(filtered, /Rewrite your profile around evidence/);
  assert.doesNotMatch(filtered, /Prepare a focused interview/);
  const fabric = await (await get('/ventures/fashion?category=Separates&q=linen')).text();
  assert.match(fabric, /The Meridian Trouser/);
  assert.doesNotMatch(fabric, /class="swatch swatch--fold-shirt"/);
  assert.match(fabric, /data-catalogue="\{&quot;column-coat&quot;/);
  const fashion = await (await get('/ventures/fashion/compare?item=fold-shirt&item=column-coat')).text();
  assert.match(fashion, /The Fold Shirt/);
  assert.match(fashion, /The Column Coat/);
  const samples = await (await get('/ventures/fashion/collection/column-coat')).text();
  assert.match(samples, /unavailable for purchase/);
  assert.match(await (await get('/search?q=doesnotexist')).text(), /No pages match/);
  assert.match(await (await get('/ventures/real-estate')).text(), /data-diligence/);
  assert.match(await (await get('/ventures/astrology')).text(), /until a verified local ephemeris is configured/);
  assert.equal((await get('/ventures/astrology/chart')).status, 404);
  assert.equal((await get('/payments')).status, 404);
});

test('account registration, sign-in, profile editing, expiry and sign-out are enforced', async (t) => {
  const { store, get, post, register } = await harness(t);
  const guest = await get('/account');
  assert.equal(guest.headers.get('location'), '/sign-in');
  const { result, cookie, target } = await register('member@example.test', '/ventures/career#enquiry');
  assert.equal(target, '/ventures/career#enquiry');
  assert.match(result.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  assert.notEqual(store.byEmail('member@example.test').credential, secret);
  assert.equal((await post('/sign-in', { email: 'member@example.test', password: 'bad password' })).status, 403);
  assert.equal((await post('/sign-in', { email: 'absent@example.test', password: 'bad password' })).status, 403);
  const profile = await post('/account/profile', { name: 'Sample member', focus: 'Product operations' }, cookie);
  assert.equal(profile.headers.get('location'), '/account?saved=1');
  const updated = await (await get('/account?saved=1', cookie)).text();
  assert.match(updated, /Product operations/);
  assert.match(updated, /Your profile was saved/);
  const loggedOut = await post('/sign-out', {}, cookie);
  assert.match(loggedOut.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await get('/account', cookie)).headers.get('location'), '/sign-in');
  const newLogin = await post('/sign-in', { email: 'member@example.test', password: secret, next: '//example.test/' });
  assert.equal(newLogin.headers.get('location'), '/account');
  assert.equal((await get('/account', cookieFrom(newLogin))).status, 200);
  const accountId = store.byEmail('member@example.test').id;
  const expired = tokenHash(token());
  store.startSession(accountId, expired, Date.now() - 1);
  assert.equal(store.session(expired), undefined);
});

test('all five horizon forms store enquiries with validated ownership and safe retries', async (t) => {
  const { get, post, register, store } = await harness(t);
  const { cookie: author } = await register('author@example.test');
  const { cookie: unrelated } = await register('unrelated@example.test');
  const ids = [];
  for (const item of horizons) {
    const form = await (await get('/ventures/' + item.slug, author)).text();
    const key = form.match(/name="key" value="([^"]+)"/)?.[1];
    assert.ok(key);
    const payload = { domain: item.slug, category: item.actions[0].value, key, detail: 'Sample validation request for ' + item.name };
    const sampleField = item.fields?.[0]?.key;
    if (sampleField) payload['context-' + sampleField] = 'Sample ' + item.name;
    const result = await post('/enquiries', payload, author);
    assert.equal(result.status, 303);
    const path = result.headers.get('location').split('?')[0];
    ids.push(path);
    assert.equal((await post('/enquiries', payload, author)).headers.get('location'), result.headers.get('location'));
    const record = await (await get('/api' + path, author)).json();
    assert.equal(record.domain, item.slug);
    assert.equal(record.status, 'received');
    if (sampleField) {
      assert.equal(record.fields[sampleField], 'Sample ' + item.name);
      assert.match(await (await get(path, author)).text(), new RegExp('Sample ' + item.name));
    }
    assert.equal((await get(path, unrelated)).status, 404);
    assert.equal((await get('/api' + path, unrelated)).status, 404);
    assert.equal((await get('/api' + path)).status, 403);
  }
  assert.equal(new Set(ids).size, 5);
  assert.equal((await post('/enquiries', { domain: 'career', category: 'hiring-brief', key: randomUUID(), detail: 'Invalid horizon category' }, author)).status, 400);
  assert.equal((await post('/enquiries', { domain: 'career', category: 'career-guidance', key: randomUUID(), detail: 'Too short' }, author)).status, 400);
  assert.equal(store.deliver(), 5);
  assert.match(await (await get('/account', author)).text(), /Your enquiry was recorded/);
  await post('/account/notifications/read', {}, author);
  assert.doesNotMatch(await (await get('/account', author)).text(), /Unread/);
});

test('operator permissions, versioned workflow changes, audit and managed content remain isolated', async (t) => {
  const { get, post, register, store } = await harness(t);
  const { cookie: member } = await register('member@example.test');
  const { cookie: prior } = await register('operator@example.test');
  assert.equal((await get('/operations', member)).status, 403);
  assert.equal(store.grant('operator@example.test', 'operator'), true);
  assert.equal((await get('/operations', prior)).status, 303);
  const login = await post('/sign-in', { email: 'operator@example.test', password: secret });
  const operator = cookieFrom(login);
  const record = await post('/enquiries', { domain: 'general', category: 'general-enquiry', key: randomUUID(), detail: 'Please record this sample request.' }, member);
  const recordId = record.headers.get('location').split('?')[0].split('/').at(-1);
  const statusPath = '/operations/enquiries/' + recordId + '/status';
  const change = { status: 'in-review', version: '1' };
  assert.equal((await post(statusPath, change, member)).status, 403);
  assert.equal((await post(statusPath, change, operator)).status, 303);
  assert.equal((await post(statusPath, change, operator)).status, 409);
  assert.equal((await post(statusPath, { status: 'resolved', version: '2' }, operator)).status, 303);
  store.deliver();
  assert.match(await (await get('/account', member)).text(), /Enquiry status changed to Resolved/);
  assert.match(await (await get('/operations', operator)).text(), /enquiry\.status\.resolved/);
  assert.doesNotMatch(JSON.stringify(store.auditEntries()), /Please record this sample request/);
  const note = { slug: 'test-note', title: 'A test note', body: 'A local draft <b>sample</b>.', state: 'draft' };
  assert.equal((await post('/operations/notes/new', note, member)).status, 403);
  assert.equal((await post('/operations/notes/new', note, operator)).status, 303);
  assert.equal((await get('/notes/test-note')).status, 404);
  assert.equal((await post('/operations/notes/test-note', { ...note, version: '1', state: 'published' }, operator)).status, 303);
  assert.equal((await post('/operations/notes/test-note', { ...note, version: '1' }, operator)).status, 409);
  assert.match(await (await get('/notes/test-note')).text(), /&lt;b&gt;sample&lt;\/b&gt;/);
  assert.match(await (await get('/search?q=test+note')).text(), /A test note/);
  store.grant('operator@example.test', 'member');
  assert.equal((await get('/operations', operator)).status, 303);
});

test('request and response boundaries support local validation and opt-in indexing', async (t) => {
  const { get, post } = await harness(t);
  const landing = await get('/');
  assert.match(landing.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(landing.headers.get('content-security-policy'), /script-src 'self' 'unsafe-inline'/);
  assert.equal(landing.headers.get('cache-control'), 'no-store');
  assert.match(await (await get('/robots.txt')).text(), /Disallow: \//);
  const institutionHtml = await (await get('/institution')).text();
  assert.match(institutionHtml, /noindex,nofollow/);
  assert.equal((await post('/register', {}, null, { origin: 'https://unrelated.example' })).status, 403);
  assert.equal((await post('/register', {}, null, { 'content-type': 'application/json' })).status, 415);
  assert.equal((await post('/register', { name: 'x'.repeat(33_000) })).status, 413);
  const media = await get('/media/aperture.jpg');
  assert.equal((await get('/media/aperture.jpg', null, { 'If-None-Match': media.headers.get('etag') })).status, 304);
  assert.equal((await get('/.env')).status, 404);
  assert.equal((await get('/main.mjs.map')).status, 404);
  const securityTxt = await get('/.well-known/security.txt');
  assert.equal(securityTxt.status, 200);
  assert.equal(securityTxt.headers.get('content-type'), 'text/plain; charset=utf-8');
  const securityBody = await securityTxt.text();
  assert.match(securityBody, /Contact: mailto:support\.tovenza@gmail\.com/);
  assert.match(securityBody, /Canonical: https:\/\/tovenza\.in\/\.well-known\/security\.txt/);
  assert.match(securityBody, /Expires: 2027-12-15T/);
  const privacy = await get('/privacy');
  assert.equal(privacy.status, 200);
  const privacyHtml = await privacy.text();
  assert.match(privacyHtml, /support\.tovenza@gmail\.com/);
  assert.match(privacyHtml, /Digital Personal Data Protection Act, 2023/);
  assert.match(privacyHtml, /Self-service account deletion is not available/);
  const terms = await get('/terms');
  assert.equal(terms.status, 200);
  const termsHtml = await terms.text();
  assert.match(termsHtml, /Terms of Use/);
  assert.match(termsHtml, /support\.tovenza@gmail\.com/);
  assert.match(institutionHtml, /href="\/privacy"/);
  assert.match(institutionHtml, /href="\/terms"/);
  assert.match(institutionHtml, /mailto:support\.tovenza@gmail\.com/);
  const mainScript = readFileSync(new URL('main.mjs', home), 'utf8');
  assert.match(mainScript, /scope === 'local' \? localStorage : sessionStorage/);
  assert.match(mainScript, /recall\('motion-paused', false, 'local'\)/);
  assert.doesNotMatch(mainScript, /recall\('shortlist', \[\], 'local'\)/);
  assert.doesNotMatch(mainScript, /recall\('diligence', \[\], 'local'\)/);
  const hosted = await harness(t, { canonicalOrigin: 'https://tovenza.example', index: true });
  const hostedRes = await hosted.get('/institution');
  assert.equal(hostedRes.headers.get('strict-transport-security'), 'max-age=63072000; includeSubDomains');
  assert.equal(hostedRes.headers.get('x-frame-options'), 'DENY');
  assert.equal(hostedRes.headers.get('x-content-type-options'), 'nosniff');
  assert.match(hostedRes.headers.get('content-security-policy'), /upgrade-insecure-requests/);
  const page = await hostedRes.text();
  assert.match(page, /rel="canonical" href="https:\/\/tovenza.example\/institution"/);
  const sitemapXml = await (await hosted.get('/sitemap.xml')).text();
  assert.match(sitemapXml, /https:\/\/tovenza\.example\/ventures\/fashion/);
  assert.match(sitemapXml, /https:\/\/tovenza\.example\/privacy/);
  const secure = await hosted.register('fixture@example.test');
  assert.match(secure.result.headers.get('set-cookie'), /; Secure/);
  assert.equal((await hosted.get('/api/account/enquiries/not-a-uuid', secure.cookie)).status, 404);
});

test('initial page assets stay within local transfer budgets', () => {
  const budgets = {
    'media/aperture.jpg': 480 * 1024,
    'media/aperture-sm.jpg': 165 * 1024,
    'style.css': 35 * 1024,
    'story.css': 5 * 1024,
    'main.mjs': 10 * 1024,
    'motion.mjs': 13 * 1024,
    'scene.mjs': 9 * 1024,
    'scroll-story.mjs': 13 * 1024,
    'media/story/institution.jpg': 110 * 1024
  };
  for (const [path, budget] of Object.entries(budgets)) {
    assert.ok(statSync(new URL(path, home)).size < budget, path + ' exceeds transfer budget');
  }
  assert.match(readFileSync(new URL('style.css', home), 'utf8'), /prefers-reduced-motion/);
});

test('chart validation rejects unsupported dates, coordinates and incomplete engine data', () => {
  assert.deepEqual(birthInputs(exampleChart), { ...exampleChart, latitude: 28.7041, longitude: 77.1025 });
  assert.equal(birthInputs({ ...exampleChart, date: '2025-02-29' }), null);
  assert.equal(birthInputs({ ...exampleChart, latitude: '72.2' }), null);
  assert.equal(birthInputs({ ...exampleChart, longitude: '180.01' }), null);
  assert.throws(() => chartFromOutput('Sun, 256.5157014'), /incomplete or invalid/);
});

test('the enabled D1 chart workflow matches the official pinned ephemeris output', {
  skip: !process.env.TOVENZA_TEST_SWETEST
}, async (t) => {
  const ephemeris = connectEphemeris(process.env.TOVENZA_TEST_SWETEST);
  const { get, post, store } = await harness(t, { ephemeris });
  assert.match(await (await get('/ventures/astrology')).text(), /Open the chart workspace/);
  assert.match(await (await get('/ventures/astrology/chart?sample=1')).text(), /2000-01-01/);
  const result = await post('/ventures/astrology/chart', exampleChart);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  const output = await result.text();
  assert.match(output, /D1 whole sign chart/);
  assert.match(output, /<th scope="row">Ascendant<\/th><td>Gemini<\/td><td>76\.2907°<\/td><td>1<\/td>/);
  assert.match(output, /<th scope="row">Sun<\/th><td>Sagittarius<\/td><td>256\.5157°<\/td><td>7<\/td>/);
  assert.equal((await post('/ventures/astrology/chart', { ...exampleChart, date: '2001-02-29' })).status, 400);
  assert.equal(store.auditEntries().length, 0);
});
