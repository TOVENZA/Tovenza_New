import { readFile } from 'node:fs/promises';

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

export async function previewRoute(req, res, path, origin) {
  if (req.socket.remoteAddress !== '127.0.0.1' || !origin.startsWith('http://')) {
    res.writeHead(403).end();
    return true;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('This preview is read-only.');
    return true;
  }

  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  if (['/register', '/sign-in'].includes(path)) {
    const body = 'Accounts are unavailable in this read-only preview.';
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }

  const isDashboard = path === '/engineering';
  const file = pages.get(path) || (
    /^\/(?:effects\.(?:js|css)|css\/[a-z-]+\.css|js\/[a-z-]+\.js|assets\/[a-z-]+\.(?:png|svg))$/.test(path)
      ? path.slice(1)
      : null
  );
  if (!file && !isDashboard) return false;
  const body = await readFile(isDashboard ? dashboard : new URL(file, editorial)).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!body) return false;

  if (file?.endsWith('.html')) {
    res.setHeader('Content-Security-Policy', [
      "default-src 'none'", "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
      "img-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'",
      "base-uri 'none'", "form-action 'none'", "object-src 'none'"
    ].join('; '));
  }
  if (isDashboard) res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");

  const type = isDashboard ? mime.html : mime[file.split('.').at(-1)];
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.byteLength });
  res.end(req.method === 'HEAD' ? undefined : body);
  return true;
}
