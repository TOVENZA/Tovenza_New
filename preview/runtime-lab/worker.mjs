import { PDFDocument, StandardFonts } from 'pdf-lib';
import { canonicalHorizons, horizonRoutes, renderHomeComposition, approvedHorizonsView } from '../horizons.mjs';
import { productView } from '../products.mjs';
import { masterSHA256, stationeryPages } from '../stationery-content.mjs';
import { astronomyView } from '../astronomy.mjs';
import { authView, page } from '../../src/views.mjs';
import { renderHandBackdrop } from '../../src/hand-layout.mjs';
import { careerLanguages } from '../career-languages.mjs';

const types = { css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', jpg: 'image/jpeg' };
const policy = "default-src 'none'; script-src 'self' https://cdn.jsdelivr.net; worker-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const common = { 'Content-Security-Policy': policy, 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };

function respond(req, body, status = 200, type = 'text/html; charset=utf-8', headers = {}) {
  return new Response(req.method === 'HEAD' ? null : body, { status, headers: { ...common, 'Content-Type': type, ...headers } });
}

async function exportPDF(env, req, query) {
  const hindi = query.get('lang') === 'hi';
  const pages = stationeryPages(query);
  if (!pages) return respond(req, 'Invalid sample selection.', 400, 'text/plain');
  const response = await env.ASSETS.fetch('http://assets/stationery.pdf');
  if (!response.ok) return respond(req, 'Approved stationery unavailable.', 503, 'text/plain');
  const data = await response.arrayBuffer();
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== masterSHA256) return respond(req, 'Approved stationery checksum mismatch.', 503, 'text/plain');
  const master = await PDFDocument.load(data);
  const result = await PDFDocument.create();
  const copied = await result.copyPages(master, pages.map(() => 0));
  const heading = await result.embedFont(StandardFonts.TimesRoman);
  const body = await result.embedFont(StandardFonts.Helvetica);
  const shaped = new Map();
  if (hindi) {
    for (const [index, asset] of [[0, 'hindi-heading'], [7, 'hindi-notice']]) {
      const image = await env.ASSETS.fetch('http://assets/' + asset + '.png');
      if (!image.ok) return respond(req, 'Approved Hindi overlay unavailable.', 503, 'text/plain');
      shaped.set(index, await result.embedPng(await image.arrayBuffer()));
    }
  }
  for (const [i, sheet] of copied.entries()) {
    result.addPage(sheet);
    pages[i].forEach((source, index) => {
      const overlay = i === 0 && shaped.get(index);
      if (overlay) {
        sheet.drawImage(overlay, { x: 72, y: 388 - 34 * index, width: overlay.width / 3, height: overlay.height / 3 });
        return;
      }
      const line = source.replaceAll('−', '-');
      const font = index === 0 ? heading : body;
      const size = index === 0 ? 17 : 11;
      if (font.widthOfTextAtSize(line, size) >= 452) throw new RangeError('Report content exceeds the approved safe area.');
      sheet.drawText(line, { font, size, x: 73, y: 394 - 34 * index });
    });
  }
  return respond(req, await result.save(), 200, 'application/pdf', { 'Content-Disposition': 'attachment; filename="tovenza-stationery-sample.pdf"' });
}

export default {
  async fetch(req, env) {
    const { pathname: path, searchParams: query } = new URL(req.url);
    const html = (title, body, status = 200, extraScript = '') => respond(req, page({ path, title, body, viewer: env.viewer, editorial: true, extraScript }), status);
    if (!['GET', 'HEAD'].includes(req.method)) return respond(req, 'Read-only compatibility candidate.', 405, 'text/plain', { Allow: 'GET, HEAD' });
    if (path === '/career/languages.json') return respond(req, await careerLanguages(), 200, 'application/json; charset=utf-8');
    if (/^\/js\/career-pdf(?:-worker)?\.mjs$/.test(path)) {
      const asset = await env.ASSETS.fetch('http://assets' + path);
      return respond(req, asset.body, asset.status, types.mjs);
    }
    if (path === '/astrology/report.pdf') return exportPDF(env, req, query);
    const horizon = canonicalHorizons.get(path) || horizonRoutes.get(path);
    if (horizon || path === '/' || path === '/index.html') {
      const source = await env.ASSETS.fetch('http://assets/index.html');
      if (!source.ok) return respond(req, 'Editorial master unavailable.', 503);
      return respond(req, renderHomeComposition(await source.text(), horizon, query));
    }
    if (path === '/ventures') return html('Horizons', approvedHorizonsView());
    if (path === '/sign-in' || path === '/register') return html('Sign in unavailable', authView(false, '/account', '', {}, true, true), 403);
    if (path === '/astrology/astronomy') {
      const content = astronomyView(query);
      return content ? html('Astronomy reference check', content) : respond(req, 'Unsupported date.', 400, 'text/plain');
    }
    const product = productView(path, query, Boolean(env.viewer), env.hosted);
    if (product) return html(product.title, product.body, 200, '/js/product-demo.js');
    if (path === '/foundations.html' || /^\/(?:style\.css|(?:main|motion|scroll-story|scene)\.mjs|effects\.(?:css|js)|(?:assets|css|js|media\/fonts)\/[a-z0-9.-]+\.(?:png|svg|css|js|woff2))$/.test(path)) {
      const asset = await env.ASSETS.fetch('http://assets' + path);
      if (asset.ok && path === '/foundations.html') return respond(req, renderHandBackdrop(await asset.text()));
      if (asset.ok) return respond(req, asset.body, 200, types[path.split('.').at(-1)] || 'text/html; charset=utf-8');
    }
    return respond(req, 'Not found', 404, 'text/plain');
  }
};
