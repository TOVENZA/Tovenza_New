import { readFile } from 'node:fs/promises';
import { localDataRoute } from '../preview/local-data.mjs';
import { careerVendorAsset } from '../preview/career-assets.mjs';
import { localSupabase } from '../preview/runtime-lab/supabase-client.mjs';
import editorial from '../preview/runtime-lab/worker.mjs';
import { search } from '../src/content.mjs';
import { authView, errorView, institutionView, page, privacyView, searchView, termsView, workspaceView } from '../src/views.mjs';

const origins = new Map([
  ['tovenza.in', 'https://tovenza.in'],
  ['www.tovenza.in', 'https://www.tovenza.in'],
  ['tovenzanew.vercel.app', 'https://tovenzanew.vercel.app']
]);
const policy = "default-src 'none'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const cookieName = '__Host-tovenza-session';
const tokenPattern = /^[a-zA-Z0-9._-]{1,3600}$/;
const assets = {
  async fetch(url) {
    const pathname = new URL(url).pathname;
    const vendor = await careerVendorAsset(pathname);
    if (vendor) return new Response(vendor);
    let path = pathname.slice(1);
    let folder = '../preview/editorial/';
    if (path === 'stationery.pdf') {
      folder = '../preview/report-templates/';
      path = 'TOVENZA-Creative-Stamp-Paper.pdf';
    } else if (/^hindi-(heading|notice)\.png$/.test(path)) {
      folder = '../preview/runtime-lab/';
    } else if (/^(?:style\.css|[a-z-]+\.mjs|media\/fonts\/[a-z0-9.-]+\.woff2)$/.test(path)) {
      folder = '../public/';
    } else if (!/^(?:[a-z-]+\.(?:html|css|js)|(?:assets|css|js)\/[a-z0-9.-]+\.(?:png|svg|css|js))$/.test(path)) {
      return new Response(null, { status: 404 });
    }
    try {
      const root = new URL(folder, import.meta.url);
      return new Response(await readFile(new URL(path, root)));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return new Response(null, { status: 404 });
    }
  }
};

class RequestError extends Error {
  constructor(status) {
    super('Request failed');
    this.status = status;
  }
}

async function formData(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') throw new RequestError(415);
  if (Number(req.headers['content-length']) > 8192) throw new RequestError(413);
  const parts = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 8192) {
      req.resume();
      throw new RequestError(413);
    }
    parts.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}

function field(form, key, { max, trim = true }) {
  const raw = form.get(key) || '';
  if (form.getAll(key).length > 1 || raw.length > max || raw.includes('\0')) throw new RequestError(400);
  return trim ? raw.trim() : raw;
}

function cookie(value = '', age = 0) {
  return cookieName + '=' + value + '; Max-Age=' + age + '; Path=/; Secure; HttpOnly; SameSite=Lax';
}

function dataStore(client, token) {
  function check(response, valid) {
    if (!valid.includes(response.status)) throw new RequestError(503);
    return response.data;
  }
  return {
    async demoRecords() {
      const rows = check(await client.list(token), [200]);
      return rows.map(row => ({ ...row, payload: JSON.stringify(row.payload) }));
    },
    async saveDemo(_owner, kind, payload) {
      const update = async () => check(await client.update(token, kind, payload), [200]).length === 1;
      if (await update()) return;
      const result = await client.insert(token, kind, payload);
      if (result.status === 409 && await update()) return;
      check(result, [201]);
    },
    async deleteDemos(owner) {
      check(await client.deleteAll(token, owner), [200, 204]);
    }
  };
}

function configuredClient(env, fetchImpl) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_')) return null;
  const url = new URL(env.SUPABASE_URL);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
  return localSupabase(url.origin, env.SUPABASE_PUBLISHABLE_KEY, fetchImpl);
}

export function createHandler(env = process.env, fetchImpl = fetch) {
  const deploymentHost = env.VERCEL_URL;
  return async function handler(req, res) {
    const host = req.headers.host;
    const origin = origins.get(host) || (host === deploymentHost && /^[a-z0-9-]+\.vercel\.app$/.test(host) ? 'https://' + host : null);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Security-Policy', policy);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!origin || !req.url?.startsWith('/') || req.url.startsWith('//')) return res.writeHead(400).end();
    const url = new URL(req.url, origin);
    if (url.origin !== origin) return res.writeHead(400).end();
    const path = url.pathname;
    const reading = ['GET', 'HEAD'].includes(req.method);
    let viewer;
    const html = (title, body, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : page({ path, title, body, viewer, editorial: true }));
      return true;
    };
    const missing = () => html('Page not found', errorView(404, 'This route is unavailable.'), 404);
    const go = (location) => res.writeHead(303, { Location: location }).end();
    const accountRead = reading && ['/account', '/account/export'].includes(path);
    const accountWrite = req.method === 'POST' && ['/account/samples', '/account/samples/delete'].includes(path);
    const signIn = path === '/sign-in';
    const signOut = path === '/sign-out' && req.method === 'POST';

    try {
      if (!reading && !(signIn && req.method === 'POST' || signOut || accountWrite)) return missing();
      if (!reading && req.headers.origin !== origin) throw new RequestError(403);
      if (path === '/register') return missing();

      const token = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
      const hasSession = Boolean(token && tokenPattern.test(token));
      const client = signIn || signOut || accountRead || accountWrite || hasSession ? configuredClient(env, fetchImpl) : null;
      if (signIn) {
        const signInView = (error, status = 200) =>
          html('Sign in', authView(false, '/account', error, {}, false, 'hosted'), status);
        if (reading) return signInView();
        if (!client) throw new RequestError(503);
        const settings = await client.settings();
        if (settings.status !== 200 || settings.data?.disable_signup !== true) throw new RequestError(503);
        const form = await formData(req);
        const email = field(form, 'email', { max: 254 }).toLowerCase();
        const password = field(form, 'password', { max: 128, trim: false });
        if (!email || !password) return signInView('Enter your email and password.', 400);
        const result = await client.passwordSignIn(email, password);
        if ([400, 401, 403, 422].includes(result.status)) return signInView('Unable to sign in with those credentials.', 403);
        if (result.status !== 200 || !tokenPattern.test(result.data?.access_token || '') ||
            !Number.isInteger(result.data?.expires_in) || result.data.expires_in < 1) throw new RequestError(503);
        res.setHeader('Set-Cookie', cookie(result.data.access_token, Math.min(result.data.expires_in, 3600)));
        return go('/account');
      }
      if (signOut) {
        if (hasSession && !client) throw new RequestError(503);
        if (hasSession) {
          const result = await client.signOut(token);
          if (![200, 204, 401, 403].includes(result.status)) throw new RequestError(503);
        }
        res.setHeader('Set-Cookie', cookie());
        return go('/');
      }
      if (hasSession && (accountRead || accountWrite || /^\/(?:career|astrology|learning)\/(?:workspace$|report$|skills\/)/.test(path))) {
        if (!client) throw new RequestError(503);
        const result = await client.user(token);
        if (result.status === 200 && result.data?.id) viewer = { id: result.data.id, name: 'invited member' };
        else if ([401, 403].includes(result.status)) res.setHeader('Set-Cookie', cookie());
        else throw new RequestError(503);
      }
      if (accountRead || accountWrite) {
        return await localDataRoute(req, res, path, origin, {
          viewer, hosted: true, store: viewer ? dataStore(client, token) : null, formData, field, limited() {}
        }, html, missing);
      }

      if (path === '/institution') return html('The Institution', institutionView(true));
      if (path === '/workspace') return html('Workspace notice', workspaceView(true));
      if (path === '/contact') return html('Contact', '<section class="shell narrow standalone"><h1>Contact</h1><p class="lede">For general enquiries or help with invited access, email <a class="underlink" href="mailto:support.tovenza@gmail.com">support.tovenza@gmail.com</a>.</p></section>');
      if (path === '/search') {
        const q = url.searchParams.get('q')?.trim().slice(0, 100) ?? '';
        const area = url.searchParams.get('area')?.slice(0, 60) ?? '';
        const results = search(q, area, [], true).filter(({ url }) => !url.startsWith('/ventures/career/resources/'));
        return html('Search', searchView(q, area, results, url.searchParams.has('q') || Boolean(area), true));
      }
      if (path === '/privacy') return html('Privacy Notice', privacyView('hosted'));
      if (path === '/terms') return html('Terms of Use', termsView('hosted'));
      if (path === '/media/institution.jpg') {
        const image = await readFile(new URL('../public/media/institution.jpg', import.meta.url));
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': image.length });
        return res.end(req.method === 'HEAD' ? undefined : image);
      }
      if (path === '/favicon.ico') return res.writeHead(302, { Location: '/assets/tovenza-icon.svg' }).end();
      const response = await editorial.fetch(new Request(url, { method: req.method }), { ASSETS: assets, viewer, hosted: true });
      for (const [key, value] of response.headers) res.setHeader(key, value);
      res.setHeader('Cache-Control', 'private, no-store');
      res.writeHead(response.status);
      res.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined);
    } catch (error) {
      if (res.headersSent) return res.end();
      const status = error instanceof RequestError ? error.status : 503;
      return html('Request unavailable', errorView(status, status === 503 ? 'The workspace is temporarily unavailable.' : 'This request could not be accepted.'), status);
    }
  };
}

export default createHandler();
