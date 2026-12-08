import { fileURLToPath } from 'node:url';
import { createStore } from './store.mjs';
import { emailFormat } from './security.mjs';

process.umask(0o077);
const [action, target] = process.argv.slice(2);
if (!['grant', 'revoke', 'deliver'].includes(action) || (action !== 'deliver' && !emailFormat.test(target || ''))) {
  process.stderr.write('Usage: npm run admin -- grant <account-email> | revoke <account-email> | deliver\n');
  process.exitCode = 1;
} else {
  const store = createStore(process.env.TOVENZA_DB || fileURLToPath(new URL('../data/tovenza.sqlite', import.meta.url)));
  try {
    if (action === 'deliver') {
      console.log('Delivered ' + store.deliver() + ' local notification events.');
    } else if (store.grant(target.trim().toLowerCase(), action === 'grant' ? 'operator' : 'member')) {
      console.log('Role updated. The account must sign in again after a role change.');
    } else {
      process.stderr.write('Create the workspace account before assigning its role.\n');
      process.exitCode = 1;
    }
  } finally {
    store.close();
  }
}
