// Read the password on stdin to keep it out of shell arguments and logs.
import { stdin } from 'node:process';
import { emailFormat, passwordHash } from '../src/security.mjs';
import { openLocalStore } from './local-store.mjs';

const [, , emailArgument] = process.argv;
const email = emailArgument?.toLowerCase();
if (!emailFormat.test(email || '') || !email.endsWith('@example.test')) {
  throw new Error('Use a synthetic address at example.test.');
}
const input = [];
let bytes = 0;
for await (const part of stdin) {
  bytes += part.length;
  if (bytes > 512) throw new Error('Password input is too long.');
  input.push(part);
}
const password = Buffer.concat(input).toString('utf8').replace(/\r?\n$/, '');
if (password.length < 12 || password.length > 128) throw new Error('Use a password of 12 to 128 characters.');
const credential = await passwordHash(password);
process.umask(0o077);
const store = openLocalStore();
try {
  if (!store.register({ email, credential, name: 'Synthetic member' })) throw new Error('That synthetic account already exists.');
  console.log('Synthetic local account provisioned.');
} finally { store.close(); }
