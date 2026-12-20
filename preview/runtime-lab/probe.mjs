// Each import is caught independently so one incompatible module does not hide the rest.
export default {
  async fetch() {
    const checks = {};
    async function probe(name, run) {
      try { checks[name] = { ok: true, value: await run() }; }
      catch (error) { checks[name] = { ok: false, error: error.message }; }
    }
    await probe('node:http actual application', async () => {
      const { app } = await import('../../src/server.mjs');
      const server = app({ analytics: false });
      const { default: http } = await import('node:http');
      if (!http || !server) throw new Error('No HTTP server shim');
      return typeof server.listen;
    });
    await probe('node:sqlite DatabaseSync', async () => {
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(':memory:');
      try { return db.prepare('SELECT 1 AS value').get().value; }
      finally { db.close(); }
    });
    await probe('node:child_process native composer', async () => {
      const { execFileSync } = await import('node:child_process');
      return execFileSync('/usr/bin/true', [], { timeout: 500 }).length;
    });
    await probe('node:fs host stylesheet', async () => {
      const { readFile } = await import('node:fs/promises');
      return (await readFile('./public/style.css')).length;
    });
    await probe('node:crypto scrypt auth primitive', async () => {
      const { passwordHash, checkPassword } = await import('../../src/security.mjs');
      return checkPassword('synthetic password', await passwordHash('synthetic password'));
    });
    return Response.json(checks);
  }
};
