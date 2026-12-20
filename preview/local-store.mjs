import { closeSync, constants, fchmodSync, mkdirSync, openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createStore } from '../src/store.mjs';

export function openLocalStore() {
  const directory = new URL('../data/order005/', import.meta.url);
  const database = new URL('workspace.sqlite', directory);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const fd = openSync(database, constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW, 0o600);
  try { fchmodSync(fd, 0o600); } finally { closeSync(fd); }
  return createStore(fileURLToPath(database));
}
