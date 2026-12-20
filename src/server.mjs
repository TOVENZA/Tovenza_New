import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './store.mjs';
import { birthInputs, connectEphemeris, exampleChart } from './ephemeris.mjs';
import {
  careerResources, contact, findTopic, horizons, horizonBySlug, products, search, statuses
} from './content.mjs';
import {
  checkPassword, emailFormat, localNext, passwordHash, rateLimits, sessionAge, sessionCookie,
  sessionToken, slugFormat, token, tokenHash, uuidFormat
} from './security.mjs';
import {
  accountView, apertureView, authView, chartView, compareView, contactView, enquiryView, errorView, esc,
  horizonView, institutionView, noteForm, operationsView, page, privacyView, productView, readingView,
  searchView, termsView, venturesView, workspaceView
} from './views.mjs';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const dataFile = fileURLToPath(new URL('../data/tovenza.sqlite', import.meta.url));
const assetTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml'
};
const indexable = [
  '/', '/institution', '/ventures', '/contact', '/workspace', '/privacy', '/terms',
  ...horizons.map((item) => `/ventures/${item.slug}`),
  ...careerResources.map((item) => `/ventures/career/resources/${item.slug}`),
  ...products.map((item) => `/ventures/fashion/collection/${item.slug}`)
];
const publicPaths = new Set([...indexable, '/search', '/ventures/fashion/compare']);
const maxBody = 32 * 1024;

class RequestError extends Error {
  constructor(status, message, back, backText) {
    super(message);
    this.status = status;
    this.back = back;
    this.backText = backText;
  }
}

async function formData(req) {
  if (Number(req.headers['content-length']) > maxBody) throw new RequestError(413, 'The submission exceeded the size limit.');
  if (req.headers['content-type']?.split(';', 1)[0] !== 'application/x-www-form-urlencoded') {
    throw new RequestError(415, 'Use the application form to submit this request.');
  }
  let length = 0;
  const parts = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > maxBody) {
      req.resume();
      throw new RequestError(413, 'The submission exceeded the size limit.');
    }
    parts.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}

function field(form, key, { min = 0, max, trim = true } = {}) {
  const raw = form.get(key) || '';
  const value = trim ? raw.trim() : raw;
  if (form.getAll(key).length > 1 || value.length < min || value.length > max || value.includes('\0')) {
    throw new RequestError(400, 'One or more fields are missing or outside their allowed length.');
  }
  return value;
}

function secureHeaders(res, secure) {
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'" + (secure ? '; upgrade-insecure-requests' : ''));
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  res.setHeader('Cache-Control', 'private, no-store');
  if (secure) res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
}

function send(req, res, status, body, type = 'text/html; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  res.end(req.method === 'HEAD' ? undefined : body);
}

function redirect(res, location, cookie) {
  if (cookie) res.setHeader('Set-Cookie', cookie);
  res.writeHead(303, { Location: location });
  res.end();
}

async function asset(req, res, path) {
  if (!/^\/(?:index\.html|(?:style|story)\.css|(?:main|motion|scene|scroll-story)\.mjs|hand-(?:mist|sharp)\.jpg|media\/[a-z0-9/.-]+|\.well-known\/security\.txt)$/.test(path)) return false;
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root) || !Object.hasOwn(assetTypes, extname(file))) return false;
  const info = await stat(file).catch((error) => {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  });
  if (!info?.isFile()) return false;
  const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
  res.setHeader(
    'Cache-Control',
    path === '/index.html'
      ? 'no-store'
      : (path.startsWith('/media/') || path === '/.well-known/security.txt' || path === '/hand-mist.jpg' || path === '/hand-sharp.jpg'
          ? 'public, max-age=86400, stale-while-revalidate=604800'
          : 'public, no-cache')
  );
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304);
    res.end();
    return true;
  }
  res.writeHead(200, { 'Content-Type': assetTypes[extname(file)], 'Content-Length': info.size });
  if (req.method === 'HEAD') res.end();
  else {
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }
  return true;
}

function originSetting(value) {
  if (!value) return '';
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.origin !== value) throw new Error('TOVENZA_ORIGIN must be an exact HTTPS origin');
  return value;
}

function localOrigin(request) {
  const host = request.headers.host || '';
  const port = request.socket?.localPort;
  return port && [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`].includes(host) ? 'http://' + host : '';
}

function forwardedOrigin(request, allowedSet, previewPattern) {
  const host = String(request.headers['x-forwarded-host'] || request.headers.host || '').split(',')[0].trim().toLowerCase();
  const proto = String(request.headers['x-forwarded-proto'] || 'https').split(',')[0].trim().toLowerCase();
  if (proto !== 'https' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) return '';
  const candidate = 'https://' + host;
  if (allowedSet.has(candidate) || previewPattern?.test(candidate)) return candidate;
  return '';
}

export function app({
  store = createStore(), canonicalOrigin = '', allowedOrigins = [], trustProxy = false,
  analytics = true, index = false, autoDeliver = false, deliverOnWrite = false, ephemeris = null,
  localPreview = null, localAccounts = false,
  logger = (event) => process.stderr.write(event + '\n')
} = {}) {
  const origin = originSetting(canonicalOrigin);
  if (index && !origin) throw new Error('Indexing requires TOVENZA_ORIGIN');
  const allowedSet = new Set([...(origin ? [origin] : []), ...allowedOrigins.map(originSetting).filter(Boolean)]);
  const previewPattern = process.env.VERCEL_ENV === 'production' ? null : /^https:\/\/tovenzanew(?:-[a-z0-9-]+)*\.vercel\.app$/;
  const secure = Boolean(origin || allowedSet.size || trustProxy);
  const allow = rateLimits();
  let activeAuthJobs = 0;
  let activeCharts = 0;
  function deliver() {
    try { store.deliver(); } catch { logger('outbox delivery failed'); }
  }
  const delivery = autoDeliver ? setInterval(deliver, 2500).unref() : null;

  const server = createServer({ requestTimeout: 12_000, headersTimeout: 8_000, maxHeaderSize: 8192 }, (req, res) => {
    handle(req, res).catch((error) => {
      if (res.headersSent) return res.destroy();
      const expected = error instanceof RequestError;
      if (!expected) logger('application request failed');
      const status = expected ? error.status : 500;
      const detail = expected ? error.message : 'Please try again in a moment.';
      if (req.url?.startsWith('/api/')) {
        return send(req, res, status, JSON.stringify({ error: detail }), 'application/json; charset=utf-8');
      }
      send(req, res, status, page({ path: '/error', title: 'Request status', editorial: Boolean(localPreview), body: errorView(status, detail, error.back, error.backText ?? (localPreview ? 'Return home' : undefined)) }));
    });
  });
  server.once('close', () => { if (delivery) clearInterval(delivery); });
  server.setTimeout(15_000, (socket) => socket.destroy());

  async function handle(req, res) {
    secureHeaders(res, secure);
    const requestOrigin = trustProxy
      ? (forwardedOrigin(req, allowedSet, previewPattern) || (req.headers['x-forwarded-host'] ? '' : origin || localOrigin(req)))
      : (origin || localOrigin(req));
    if (!requestOrigin || !req.url?.startsWith('/') || req.url.startsWith('//')) {
      throw new RequestError(400, 'The request address is invalid.');
    }
    const url = new URL(req.url, requestOrigin);
    if (url.origin !== requestOrigin) throw new RequestError(400, 'The request address is invalid.');
    const path = url.pathname === '/' ? '/' : url.pathname.replace(/\/$/, '');
    const query = url.searchParams;
    const reading = req.method === 'GET' || req.method === 'HEAD';
    const rawSession = sessionToken(req, secure);
    const hash = rawSession ? tokenHash(rawSession) : null;
    const viewer = hash ? store.session(hash) : null;
    const html = (title, body, options = {}) => {
      const visible = publicPaths.has(path) || options.published;
      const status = options.status || 200;
      if (analytics && visible && status === 200 && req.method === 'GET') {
        try { store.countPage(path); } catch { logger('page count write failed'); }
      }
      send(req, res, status, page({ path, title, viewer, body, origin, editorial: Boolean(localPreview), index: index && (indexable.includes(path) || options.published), ...options }));
    };
    const json = (body) => send(req, res, 200, JSON.stringify(body), 'application/json; charset=utf-8');
    const invalid = (message, href, title) => { throw new RequestError(400, message, href, title); };
    const missing = () => { throw new RequestError(404, 'The page or record you requested is unavailable.'); };
    function member() {
      if (viewer) return true;
      if (path.startsWith('/api/')) throw new RequestError(403, 'Sign in to access this workspace record.');
      redirect(res, '/sign-in');
      return false;
    }
    function operator() {
      if (!member()) return false;
      if (viewer.role !== 'operator') throw new RequestError(403, 'This page requires an operator account.', '/account', 'Back to your account');
      return true;
    }
    function limited(group, limit) {
      const forwarded = trustProxy ? String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
      const key = group + ':' + (forwarded || req.socket?.remoteAddress || 'local');
      if (allow(key, limit)) return;
      res.setHeader('Retry-After', '60');
      throw new RequestError(429, 'Too many requests. Try again in about a minute.');
    }

    if (localPreview && await localPreview(req, res, path, requestOrigin, {
      localAccounts, viewer, store, limited, formData, field
    })) return;
    if (reading && await asset(req, res, path)) return;

    if (reading) {
      if (path === '/') {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'" + (secure ? '; upgrade-insecure-requests' : '')
        );
        if (await asset(req, res, '/index.html')) return;
      }
      if (path === '/institution') return html('The Institution', institutionView(Boolean(localPreview)));
      if (path === '/ventures') return html('Tovenza Ventures', venturesView());
      if (path === '/contact') return html('Contact', contactView(contact, viewer, randomUUID()));
      if (path === '/workspace') return html('Workspace notice', workspaceView(Boolean(localPreview)));
      if (path === '/privacy') return html('Privacy Notice', privacyView(Boolean(localPreview)));
      if (path === '/terms') return html('Terms of Use', termsView(Boolean(localPreview)));
      if (path === '/search' || path === '/api/search') {
        limited('search', 120);
        const q = (query.get('q') || '').trim().slice(0, 100);
        const area = (query.get('area') || '').slice(0, 40);
        const results = search(q, area, store.publishedNotes(), Boolean(localPreview));
        return path.startsWith('/api/') ? json({ results }) : html('Search', searchView(q, area, results, query.has('q') || query.has('area'), Boolean(localPreview)));
      }
      if (path === '/robots.txt') {
        const rules = index ? `User-agent: *\nAllow: /\nDisallow: /account\nDisallow: /operations\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';
        return send(req, res, 200, rules, 'text/plain; charset=utf-8');
      }
      if (path === '/sitemap.xml') {
        const routes = index ? [...indexable, ...store.publishedNotes().map((note) => '/notes/' + note.slug)] : [];
        const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          routes.map((route) => '<url><loc>' + esc(origin + route) + '</loc></url>').join('') + '</urlset>';
        return send(req, res, 200, xml, 'application/xml; charset=utf-8');
      }
      const workspace = localPreview && path.match(/^\/ventures\/(career|astrology)\/workspace$/);
      const horizon = workspace || path.match(/^\/ventures\/([a-z-]+)$/);
      if (horizon) {
        const item = horizonBySlug(horizon[1]);
        if (!item) return missing();
        return html(item.name, horizonView(item, query, viewer, randomUUID(), Boolean(ephemeris), Boolean(workspace)), { description: item.summary });
      }
      if (path === '/ventures/astrology/chart') {
        if (!ephemeris) return missing();
        return html('D1 chart workspace', chartView(query.get('sample') === '1' ? exampleChart : {}));
      }
      if (path.startsWith('/ventures/career/resources/')) {
        const item = careerResources.find(({ slug }) => path === '/ventures/career/resources/' + slug);
        if (!item) return missing();
        return html(item.name, readingView('Career resources · ' + item.topic, item.name, item.body, localPreview ? '/ventures/career/workspace#resources' : '/ventures/career#resources', 'Back to career resources'), { description: item.description });
      }
      if (path.startsWith('/ventures/fashion/collection/')) {
        const item = products.find(({ slug }) => path === '/ventures/fashion/collection/' + slug);
        if (!item) return missing();
        return html(item.name, productView(item), { description: 'Sample design study. ' + item.note });
      }
      if (path === '/ventures/fashion/compare') {
        const chosen = [...new Set(query.getAll('item'))].slice(0, products.length);
        return html('Compare fashion studies', compareView(chosen.map((slug) => products.find((item) => item.slug === slug)).filter(Boolean)));
      }
      if (path === '/sign-in' || path === '/register') {
        if (viewer) return redirect(res, localNext(query.get('next')));
        return html(path === '/register' ? 'Create an account' : 'Sign In', authView(path === '/register', localNext(query.get('next')), '', {}, false, localAccounts));
      }
      if (path === '/account') {
        if (!member()) return;
        return html('Your account', accountView(viewer, store.accountEnquiries(viewer.id), store.notifications(viewer.id), query.get('saved') === '1'));
      }
      const accountRecord = path.match(/^(\/api)?\/account\/enquiries\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/);
      if (accountRecord) {
        if (!member()) return;
        limited('account-read', 120);
        const item = store.ownedBy(accountRecord[2], viewer.id);
        if (!item) return missing();
        if (accountRecord[1]) {
          const { id, domain, category, status, detail, structured, created_at, updated_at } = item;
          return json({ id, domain, category, status, detail, fields: JSON.parse(structured), created_at, updated_at });
        }
        return html('Your enquiry', enquiryView(item, false, query.get('recorded') === '1' ? 'Your enquiry was recorded.' : ''));
      }
      if (path === '/operations') {
        if (!operator()) return;
        const domain = findTopic(query.get('domain')) ? query.get('domain') : '';
        const status = statuses.includes(query.get('status')) ? query.get('status') : '';
        return html('Operations', operationsView(store.queue(domain, status), domain, status, store.notes(), store.auditEntries(), store.outboxCounts(), store.pageCounts(), Boolean(localPreview)));
      }
      if (path.startsWith('/operations/enquiries/')) {
        if (!operator()) return;
        const item = store.operatorEnquiry(path.slice('/operations/enquiries/'.length));
        if (!item) return missing();
        return html('Operations enquiry', enquiryView(item, true, query.get('updated') === '1' ? 'Status updated.' : ''));
      }
      if (path.startsWith('/operations/notes/')) {
        if (!operator()) return;
        const slug = path.slice('/operations/notes/'.length);
        const creating = slug === 'new';
        const note = creating ? {} : store.note(slug);
        if (!note) return missing();
        return html(creating ? 'Create a note' : 'Edit note', noteForm(note, creating));
      }
      if (path.startsWith('/notes/')) {
        const note = store.note(path.slice('/notes/'.length));
        if (note?.state !== 'published') return missing();
        return html(note.title, readingView('Institutional notes', note.title, note.body.split(/\r?\n\s*\r?\n/u), '/search', 'Search Tovenza'), { published: true, description: note.body.slice(0, 150) });
      }
      return missing();
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, HEAD, POST');
      throw new RequestError(405, 'This request method is unavailable.');
    }
    if (req.headers.origin !== requestOrigin) {
      throw new RequestError(403, 'Submit this form directly from the Tovenza workspace.');
    }
    limited('write', 90);

    if (path === '/ventures/astrology/chart') {
      if (!ephemeris) return missing();
      limited('chart', 10);
      const form = await formData(req);
      const fields = Object.fromEntries(['date', 'time', 'latitude', 'longitude'].map((key) => [key, field(form, key, { max: 12 })]));
      const input = birthInputs(fields);
      if (!input) return html('D1 chart workspace', chartView(fields, null, 'Check the UTC date, time, and supported coordinate range.'), { status: 400 });
      if (activeCharts >= 2) {
        res.setHeader('Retry-After', '3');
        throw new RequestError(429, 'The calculation engine is busy. Please try again in a few seconds.');
      }
      activeCharts += 1;
      let chart;
      try {
        chart = await ephemeris(input);
      } catch {
        logger('ephemeris calculation failed');
        return html('D1 chart workspace', chartView(fields, null, 'The engine could not calculate this chart. Please try again.'), { status: 503 });
      } finally {
        activeCharts -= 1;
      }
      return html('D1 chart workspace', chartView(fields, chart));
    }

    if (path === '/sign-in' || path === '/register') {
      limited('auth', 14);
      const form = await formData(req);
      const register = path === '/register';
      const email = field(form, 'email', { max: 254 }).toLowerCase();
      const next = localNext(form.get('next'));
      const name = register ? field(form, 'name', { max: 80 }) : '';
      const password = field(form, 'password', { max: 128, trim: false });
      const authError = (message, status = 400) => html(register ? 'Create an account' : 'Sign In', authView(register, next, message, { email, name }, false, localAccounts), { status });
      if (!emailFormat.test(email) || !password || (register && (!name || password.length < 12))) {
        return authError(register ? 'Enter a name, a valid email, and a password of at least 12 characters.' : 'Enter a valid email and your password.');
      }
      if (activeAuthJobs >= 4) {
        res.setHeader('Retry-After', '3');
        throw new RequestError(429, 'Sign-in is busy. Try again in a few seconds.');
      }
      activeAuthJobs += 1;
      let id;
      try {
        if (register) id = store.register({ email, name, credential: await passwordHash(password) });
        else {
          const account = store.byEmail(email);
          const verified = await checkPassword(password, account?.credential);
          if (account && verified) id = account.id;
        }
      } finally {
        activeAuthJobs -= 1;
      }
      if (!id) return authError(register ? 'The workspace could not create this account. Try signing in if you already registered.' : 'The email or password did not match.', register ? 409 : 403);
      if (viewer) store.endSession(viewer.id, hash);
      const raw = token();
      store.startSession(id, tokenHash(raw), Date.now() + sessionAge * 1000);
      return redirect(res, next, sessionCookie(raw, secure));
    }

    if (!member()) return;
    if (path === '/sign-out') {
      store.endSession(viewer.id, hash);
      return redirect(res, '/', sessionCookie('', secure, 0));
    }
    if (path === '/account/profile') {
      const form = await formData(req);
      const name = field(form, 'name', { min: 1, max: 80 });
      const focus = field(form, 'focus', { max: 500 });
      store.profile(viewer.id, { name, focus });
      return redirect(res, '/account?saved=1');
    }
    if (path === '/account/notifications/read') {
      store.markNotifications(viewer.id);
      return redirect(res, '/account');
    }
    if (path === '/enquiries') {
      const form = await formData(req);
      const domain = field(form, 'domain', { max: 24 });
      const category = field(form, 'category', { max: 40 });
      const key = field(form, 'key', { max: 36 });
      const topic = findTopic(domain);
      const back = domain === 'general' ? '/contact#enquiry' : topic ? '/ventures/' + topic.slug + '#enquiry' : '/ventures';
      if (!topic || !topic.actions.some((item) => item.value === category) || !uuidFormat.test(key)) {
        return invalid('Choose a request type from the enquiry form.', back, 'Return to the enquiry form');
      }
      const detail = (form.get('detail') || '').trim();
      if (form.getAll('detail').length !== 1 || detail.length < 15 || detail.length > 2000 || detail.includes('\0')) {
        return invalid('Enter a description between 15 and 2,000 characters.', back, 'Return to the enquiry form');
      }
      const structured = Object.fromEntries((topic.fields ?? []).map(({ key, max }) => [key, field(form, 'context-' + key, { max })]));
      const id = store.submit(viewer.id, { domain, category, detail, key, structured });
      if (deliverOnWrite) deliver();
      return redirect(res, '/account/enquiries/' + id + '?recorded=1');
    }
    const change = path.match(/^\/operations\/enquiries\/([a-f0-9-]+)\/status$/);
    if (change) {
      if (!operator()) return;
      const form = await formData(req);
      const version = Number(field(form, 'version', { min: 1, max: 15 }));
      const status = field(form, 'status', { min: 1, max: 20 });
      if (!Number.isSafeInteger(version) || version < 1 || !statuses.includes(status)) return invalid('Choose an allowed enquiry status.');
      const result = store.setStatus(viewer.id, change[1], version, status);
      if (result === 'missing') return missing();
      const back = '/operations/enquiries/' + change[1];
      if (result === 'conflict') throw new RequestError(409, 'Reload the enquiry to see its latest status and available actions.', back, 'Reload enquiry');
      if (deliverOnWrite) deliver();
      return redirect(res, back + '?updated=1');
    }
    if (path.startsWith('/operations/notes/')) {
      if (!operator()) return;
      const form = await formData(req);
      const route = path.slice('/operations/notes/'.length);
      const creating = route === 'new';
      const slug = creating ? field(form, 'slug', { min: 1, max: 64 }) : route;
      if (!slugFormat.test(slug) || slug === 'new') return invalid('Use a unique URL name with lowercase letters, digits, and hyphens.');
      if (creating && store.note(slug)) throw new RequestError(409, 'That URL name is already in use.');
      if (!creating && !store.note(slug)) return missing();
      const title = field(form, 'title', { min: 1, max: 110 });
      const body = field(form, 'body', { min: 10, max: 6000 });
      const state = field(form, 'state', { min: 1, max: 9 });
      if (!['draft', 'published'].includes(state)) return invalid('Choose a visibility setting.');
      const expected = creating ? undefined : Number(field(form, 'version', { min: 1, max: 15 }));
      if (!creating && (!Number.isSafeInteger(expected) || expected < 1)) return invalid('Reload the note and try again.');
      if (!store.saveNote(viewer.id, { slug, title, body, state, expected })) {
        throw new RequestError(409, 'Another operator saved a version of this note. Reload the note before editing.', '/operations/notes/' + slug, 'Reload note');
      }
      return redirect(res, '/operations/notes/' + slug);
    }
    return missing();
  }

  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const store = createStore(process.env.TOVENZA_DB || dataFile);
  const port = Number(process.env.PORT || 4173);
  let ephemeris;
  try {
    ephemeris = connectEphemeris(process.env.TOVENZA_SWETEST);
  } catch {
    process.stderr.write('Chart workspace disabled because the configured engine did not pass its reference check.\n');
  }
  const server = app({
    store, ephemeris, autoDeliver: true, canonicalOrigin: process.env.TOVENZA_ORIGIN,
    index: process.env.TOVENZA_INDEX === '1', analytics: process.env.TOVENZA_ANALYTICS !== '0'
  });
  server.listen(port, '127.0.0.1', () => process.stdout.write(`Tovenza at http://127.0.0.1:${server.address().port}\n`));
  const stop = () => server.close(() => store.close());
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
let vercelServer = null;
if (!process.argv[1] || resolve(process.argv[1]) !== fileURLToPath(import.meta.url)) {
  let ephemeris = null;
  if (process.env.TOVENZA_SWETEST) {
    try {
      ephemeris = connectEphemeris(process.env.TOVENZA_SWETEST);
    } catch {}
  }
  vercelServer = app({
    ...(process.env.TOVENZA_DB ? { store: createStore(process.env.TOVENZA_DB) } : {}),
    ephemeris,
    trustProxy: true,
    deliverOnWrite: true,
    canonicalOrigin: process.env.TOVENZA_ORIGIN || (process.env.VERCEL_ENV === 'production' ? 'https://tovenza.in' : ''),
    allowedOrigins: process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [],
    index: process.env.TOVENZA_INDEX === '1',
    analytics: process.env.TOVENZA_ANALYTICS !== '0'
  });
}

export default vercelServer;
