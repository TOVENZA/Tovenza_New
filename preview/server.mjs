import { previewRoute } from './routes.mjs';

if (process.env.VERCEL || process.env.NODE_ENV === 'production' || process.env.TOVENZA_DB) {
  throw new Error('Run the preview locally with no application database configured.');
}

const port = Number(process.env.PREVIEW_PORT || '8001');
if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 8000) {
  throw new Error('Choose a loopback PREVIEW_PORT between 1024 and 65535 other than 8000.');
}

const { app } = await import('../src/server.mjs');
const server = app({ analytics: false, localPreview: previewRoute });
server.listen(port, '127.0.0.1', () => {
  console.log(`Editorial preview http://localhost:${port}/`);
  console.log(`Engineering dashboard http://localhost:${port}/engineering`);
});
