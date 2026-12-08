import { mkdirSync } from 'node:fs';
import { app } from '../src/server.mjs';
import { createStore } from '../src/store.mjs';

// Vercel serverless: /var/task is read-only; /tmp is writable per-instance
// (ephemeral across cold starts until a hosted database is connected).
mkdirSync('/tmp/tovenza', { recursive: true });
const store = createStore(process.env.TOVENZA_DB || '/tmp/tovenza/tovenza.sqlite');
const server = app({
  store,
  autoDeliver: false,
  deliverOnWrite: true,
  trustProxy: true,
  allowedOrigins: [
    'https://tovenzanew.vercel.app',
    'https://www.tovenza.in',
    'https://tovenza.in'
  ],
  canonicalOrigin: process.env.TOVENZA_ORIGIN || '',
  index: process.env.TOVENZA_INDEX === '1',
  analytics: process.env.TOVENZA_ANALYTICS !== '0'
});

export default function handler(req, res) {
  server.emit('request', req, res);
}
