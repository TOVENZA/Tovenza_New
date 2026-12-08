import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findTopic } from '../src/content.mjs';
import { emailFormat, passwordHash, slugFormat } from '../src/security.mjs';
import { createStore } from '../src/store.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const folder = join(project, 'data');
const database = join(folder, 'tovenza-demo.sqlite');

async function seedDemo() {
  const fixture = JSON.parse(readFileSync(join(project, 'fixtures', 'demo-data.json'), 'utf8'));
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const staging = mkdtempSync(join(folder, '.demo-'));
  const stagedDatabase = join(staging, 'demo.sqlite');
  const credentials = [];

  try {
    const store = createStore(stagedDatabase);
    try {
      const accounts = {};
      for (const role of ['member', 'operator']) {
        const { email, name, focus = '' } = fixture.profiles[role];
        if (!emailFormat.test(email) || !email.endsWith('.test') || !name?.trim()) {
          throw new Error('Demo profiles need names and fictional .test email addresses.');
        }
        const password = randomBytes(18).toString('base64url');
        const id = store.register({ email, name, credential: await passwordHash(password) });
        if (!id) throw new Error('Demo profile addresses must be unique.');
        store.profile(id, { name, focus });
        accounts[role] = id;
        credentials.push({ role, email, password });
        if (role === 'operator') store.grant(email, role);
      }

      for (const entry of fixture.enquiries) {
        const topic = findTopic(entry.domain);
        if (!topic?.actions.some((action) => action.value === entry.category) ||
            typeof entry.detail !== 'string' || entry.detail.trim().length < 15) {
          throw new Error('Check the demo enquiry category and detail for ' + entry.domain + '.');
        }
        const id = store.submit(accounts.member, { ...entry, key: randomUUID() });
        for (const [index, step] of (entry.steps ?? []).entries()) {
          if (store.setStatus(accounts.operator, id, index + 1, step) !== 'updated') {
            throw new Error('Invalid demo status transition for ' + entry.domain + '.');
          }
        }
      }

      for (const note of fixture.notes) {
        if (!slugFormat.test(note.slug) || !['draft', 'published'].includes(note.state) ||
            !store.saveNote(accounts.operator, note)) {
          throw new Error('Demo notes need distinct slugs and a valid publication state.');
        }
      }
      while (store.deliver() > 0) {
        // Drain any remaining batches.
      }
    } finally {
      store.close();
    }

    try {
      // Publish the complete database atomically without overwriting existing data.
      linkSync(stagedDatabase, database);
    } catch (error) {
      if (error.code === 'EEXIST') return [];
      throw error;
    }

    return credentials;
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

process.umask(0o077);
const credentials = existsSync(database) ? [] : await seedDemo();
if (credentials.length) {
  console.log('Fictional demo accounts. Passwords are shown once.');
  for (const { role, email, password } of credentials) {
    console.log(role + ': ' + email + ' | password: ' + password);
  }
} else {
  console.log('Using the existing demo database. Sign in with the credentials from the first run.');
}

const server = spawn(process.execPath, ['--env-file-if-exists=.env', 'src/server.mjs'], {
  cwd: project,
  env: { ...process.env, TOVENZA_DB: database, TOVENZA_ORIGIN: '', TOVENZA_INDEX: '0' },
  stdio: 'inherit'
});

server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.on('exit', (status) => { process.exitCode = status ?? 0; });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.kill(signal));
}
