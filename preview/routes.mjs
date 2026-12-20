import { readFile } from 'node:fs/promises';
import { authView, errorView, page } from '../src/views.mjs';
import { renderHandBackdrop } from '../src/hand-layout.mjs';
import { careerVendorAsset } from './career-assets.mjs';
import { careerLanguages } from './career-languages.mjs';
import { auditIndex, auditStates } from './design-audit.mjs';
import { approvedHorizonsView, canonicalHorizons, horizonRoutes, renderHomeComposition } from './horizons.mjs';

import { productView } from './products.mjs';
import { localDataRoute } from './local-data.mjs';
import { astronomyView } from './astronomy.mjs';
import { sendStationeryReport } from './stationery.mjs';

const editorial = new URL('./editorial/', import.meta.url);
const dashboard = new URL('./dashboard.html', import.meta.url);
const mime = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  png: 'image/png',
  svg: 'image/svg+xml'
};
const pages = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/foundations.html', 'foundations.html'],
  ['/favicon.ico', 'assets/tovenza-icon.svg']
]);

export async function previewRoute(req, res, path, origin, context = {}) {
  if (req.socket.remoteAddress !== '127.0.0.1' || !origin.startsWith('http://')) {
    res.writeHead(403).end();
    return true;
  }
  const reading = req.method === 'GET' || req.method === 'HEAD';
  const accountRead = ['/account', '/account/export'].includes(path) && reading;
  const accountWrite = ['/account/samples', '/account/samples/delete'].includes(path) && req.method === 'POST';
  const auth = path === '/sign-in' && (reading || req.method === 'POST') || path === '/sign-out' && req.method === 'POST';
  if (context.localAccounts && auth) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return false;
  }
  if (!reading && !(context.localAccounts && accountWrite)) {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('This preview is read-only.');
    return true;
  }

  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  function html(title, body, status = 200, extraScript = '') {
    const content = page({ path, title, body, viewer: context.viewer, editorial: true, extraScript });
    res.writeHead(status, { 'Content-Type': mime.html, 'Content-Length': Buffer.byteLength(content) });
    res.end(req.method === 'HEAD' ? undefined : content);
    return true;
  }

  if (context.localAccounts && (accountRead || accountWrite)) {
    return localDataRoute(req, res, path, origin, context, html,
      () => html('Page not found', errorView(404, 'This record is unavailable.'), 404));
  }

  if (path === '/engineering') return html('Engineering progress', await readFile(dashboard, 'utf8'));
  if (path === '/engineering/design') return html('Global Design Consistency', auditIndex());
  if (path.startsWith('/engineering/states/')) {
    const slug = path.slice('/engineering/states/'.length);
    if (!Object.hasOwn(auditStates, slug)) return html('Page not found', errorView(404, 'This visual audit sample is unavailable.', '/engineering/design', 'Back to the visual audit'), 404);
    const [title, view] = auditStates[slug];
    res.setHeader('Content-Security-Policy', res.getHeader('Content-Security-Policy').replace("form-action 'self'", "form-action 'none'"));
    return html(title, '<p class="preview-note small">Synthetic sample for the visual audit. Submissions are disabled.</p>' + view());
  }

  if (path === '/register' || path === '/sign-in') {
    const register = path === '/register';
    return html(register ? 'Create an account' : 'Sign In', authView(register, '/account', '', {}, true), 403);
  }

  if (path === '/ventures/astrology/chart') return html('D1 chart method', `<section class="shell narrow standalone">
    <a class="underlink crumb" href="/ventures/astrology/workspace">Astrology workspace</a>
    <h1>D1 chart method</h1>
    <p class="lede">The D1 chart shows traditional sidereal planetary positions and whole-sign houses.</p>
    <section class="special-section" aria-labelledby="chart-inputs">
      <h2 id="chart-inputs">Inputs and method</h2>
      <p>A verified calculation uses a date, UTC time, and birthplace latitude and longitude. The existing engine adapter is configured for Sidereal Lahiri, whole-sign houses, and the mean lunar node.</p>
      <p class="editorial-panel">Calculation is unavailable in this preview until the local ephemeris passes its reference check. This page collects no birth information.</p>
    </section>
    <section class="special-section" aria-labelledby="chart-review">
      <h2 id="chart-review">Interpretation and human review</h2>
      <p>Chart calculation, interpretation, and human review are separate stages. Interpretation and report requests are unavailable in this preview.</p>
    </section>
  </section>`);
  if (path === '/ventures') return html('Horizons', approvedHorizonsView());
  const query = new URL(req.url, origin).searchParams;
  if (path === '/career/languages.json') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : await careerLanguages());
    return true;
  }
  const vendor = await careerVendorAsset(path);
  if (vendor) {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : vendor);
    return true;
  }
  if (path === '/astrology/report.pdf') return sendStationeryReport(req, res, query, html, context.limited);
  if (path === '/astrology/astronomy') {
    const view = astronomyView(query);
    return view ? html('Astronomy reference check', view) : html('Unsupported reference date', errorView(400, 'Choose one of the fixed reference dates.', '/astrology/astronomy', 'Back to astronomy'), 400);
  }
  const product = productView(path, query, Boolean(context.viewer));
  if (product) return html(product.title, product.body, 200, '/js/product-demo.js');
  const horizon = canonicalHorizons.get(path) || horizonRoutes.get(path);
  if (!horizon && path.startsWith('/ventures/') && !/^\/ventures\/(?:career|astrology)\//.test(path)) {
    return html('Page not found', errorView(404, 'This Horizon is unavailable.', '/ventures', 'Browse Horizons'), 404);
  }

  const file = (horizon && 'index.html') || pages.get(path) || (
    /^\/(?:effects\.(?:js|css)|css\/[a-z-]+\.css|js\/[a-z-]+\.js|assets\/[a-z-]+\.(?:png|svg))$/.test(path)
      ? path.slice(1)
      : null
  );
  if (!file) return false;
  const source = await readFile(new URL(file, editorial)).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!source) return false;
  const body = file === 'index.html' ? Buffer.from(renderHomeComposition(source.toString('utf8'), horizon, query)) :
    file === 'foundations.html' ? Buffer.from(renderHandBackdrop(source.toString('utf8'))) : source;

  if (file?.endsWith('.html')) {
    res.setHeader('Content-Security-Policy', [
      "default-src 'none'", "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
      "img-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'",
      "base-uri 'none'", file === 'index.html' && !horizon ? "form-action 'self'" : "form-action 'none'", "object-src 'none'"
    ].join('; '));
  }
  const type = mime[file.split('.').at(-1)];
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.byteLength });
  res.end(req.method === 'HEAD' ? undefined : body);
  return true;
}
