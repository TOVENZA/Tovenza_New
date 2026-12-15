import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const cost = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const emptyCredential = '00000000000000000000000000000000:' + '00'.repeat(64);
export const sessionAge = 12 * 60 * 60;
export const token = () => randomBytes(32).toString('base64url');
export const tokenHash = (value) => createHash('sha256').update(value).digest('hex');
export const emailFormat = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u;
export const uuidFormat = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u;
export const slugFormat = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export async function passwordHash(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, cost);
  return salt.toString('hex') + ':' + key.toString('hex');
}

export async function checkPassword(password, encoded = emptyCredential) {
  const [salt, key] = encoded.split(':');
  const computed = await derive(password, Buffer.from(salt, 'hex'), 64, cost);
  return timingSafeEqual(computed, Buffer.from(key, 'hex'));
}

function cookieName(secure) {
  return secure ? '__Host-tovenza_session' : 'tovenza_session';
}

export function sessionToken(request, secure) {
  const name = cookieName(secure) + '=';
  const field = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(name));
  const value = field?.slice(name.length);
  return /^[\w-]{43}$/.test(value || '') ? value : null;
}

export function sessionCookie(value, secure, maxAge = sessionAge) {
  return `${cookieName(secure)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function localNext(value) {
  try {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') ||
        /[\\\u0000-\u0020\u007f]/u.test(value)) return '/account';
    const url = new URL(value, 'https://local.invalid');
    if (url.pathname === '/contact' || /^\/ventures\/[a-z-]+$/.test(url.pathname)) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // An invalid destination falls back to the account.
  }
  return '/account';
}

export function rateLimits(windowMs = 60_000) {
  const entries = new Map();
  let pruneAt = 0;
  return function allow(key, limit, now = Date.now()) {
    if (now >= pruneAt) {
      for (const [k, value] of entries) if (value.until <= now) entries.delete(k);
      pruneAt = now + windowMs;
    }
    const entry = entries.get(key);
    if (!entry || entry.until <= now) {
      if (entries.size >= 10000 && !entry) {
        for (const [k, value] of entries) if (value.until <= now) entries.delete(k);
        if (entries.size >= 10000) entries.delete(entries.keys().next().value);
      }
      entries.set(key, { hits: 1, until: now + windowMs });
      return true;
    }
    entry.hits += 1;
    return entry.hits <= limit;
  };
}
