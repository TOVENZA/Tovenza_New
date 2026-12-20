import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { labels, transitions } from './content.mjs';

const version = 3;
const initialSchema = `
  CREATE TABLE users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE UNIQUE, credential TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','operator')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) STRICT;
  CREATE TABLE profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL, focus TEXT NOT NULL DEFAULT ''
  ) STRICT;
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX sessions_expiry ON sessions(expires_at);
  CREATE TABLE enquiries (
    id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
    domain TEXT NOT NULL, category TEXT NOT NULL, detail TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','in-review','resolved','closed')),
    version INTEGER NOT NULL DEFAULT 1, submission_key TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(owner_id, submission_key)
  ) STRICT;
  CREATE INDEX enquiries_owner ON enquiries(owner_id, created_at DESC);
  CREATE INDEX enquiries_domain ON enquiries(domain, status, created_at DESC);
  CREATE TABLE notes (
    slug TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('draft','published')),
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) STRICT;
  CREATE TABLE outbox (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, enquiry_id TEXT NOT NULL REFERENCES enquiries(id),
    payload TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','done','dead')),
    attempts INTEGER NOT NULL DEFAULT 0, available_at INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT
  ) STRICT;
  CREATE INDEX outbox_ready ON outbox(state, available_at, created_at);
  CREATE TABLE notifications (
    id TEXT PRIMARY KEY REFERENCES outbox(id), user_id TEXT NOT NULL REFERENCES users(id),
    enquiry_id TEXT NOT NULL REFERENCES enquiries(id), summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, read_at TEXT
  ) STRICT;
  CREATE INDEX notifications_user ON notifications(user_id, created_at DESC);
  CREATE TABLE audit (
    id INTEGER PRIMARY KEY, actor_id TEXT REFERENCES users(id), event TEXT NOT NULL,
    target TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) STRICT;
  CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN
    SELECT RAISE(ABORT, 'Audit records are append-only');
  END;
  CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN
    SELECT RAISE(ABORT, 'Audit records are append-only');
  END;
  CREATE TABLE page_counts (
    day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY(day, path)
  ) STRICT;
`;

export function createStore(file = ':memory:') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file, { timeout: 5000, enableForeignKeyConstraints: true });

  function atomic(callback) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = callback();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  db.exec('PRAGMA journal_mode = WAL; PRAGMA trusted_schema = OFF;');
  atomic(() => {
    const current = db.prepare('PRAGMA user_version').get().user_version;
    if (current > version) throw new Error('Database requires a newer application version');
    if (current === 0) db.exec(initialSchema);
    if (current < 2) {
      db.exec(`
        ALTER TABLE enquiries ADD COLUMN structured TEXT NOT NULL DEFAULT '{}';
        ALTER TABLE notes ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
        PRAGMA user_version = 2;
      `);
    }
    if (current < 3) db.exec(`
      CREATE TABLE demo_records (
        owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK(kind IN ('career','draft','astrology','report','learning')),
        payload TEXT NOT NULL CHECK(length(payload) <= 256),
        consented_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(owner_id, kind)
      ) STRICT;
      PRAGMA user_version = 3;
    `);

  });

  const sql = new Map();
  function statement(query) {
    if (!sql.has(query)) sql.set(query, db.prepare(query));
    return sql.get(query);
  }
  const get = (query, ...params) => statement(query).get(...params);
  const all = (query, ...params) => statement(query).all(...params);
  const run = (query, ...params) => statement(query).run(...params);
  const audit = (actor, event, target = null) => run('INSERT INTO audit(actor_id, event, target) VALUES(?, ?, ?)', actor, event, target);
  const enqueue = (type, enquiry, status) => run(
    'INSERT INTO outbox(id, type, enquiry_id, payload) VALUES(?, ?, ?, ?)',
    randomUUID(), type, enquiry, JSON.stringify({ status })
  );
  const byEmail = (email) => get('SELECT id, email, credential, role FROM users WHERE email=?', email);

  return {
    close: () => db.close(),
    demoRecords: (owner) => all('SELECT kind,payload,consented_at,updated_at FROM demo_records WHERE owner_id=? ORDER BY kind', owner),
    saveDemo(owner, kind, payload) {
      run(`INSERT INTO demo_records(owner_id,kind,payload) VALUES(?,?,?)
        ON CONFLICT(owner_id,kind) DO UPDATE SET payload=excluded.payload, updated_at=CURRENT_TIMESTAMP`,
      owner, kind, JSON.stringify(payload));
    },
    deleteDemos(owner) { run('DELETE FROM demo_records WHERE owner_id=?', owner); },
    byEmail,
    register({ email, credential, name }) {
      return atomic(() => {
        const id = randomUUID();
        const insert = run('INSERT INTO users(id,email,credential) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING', id, email, credential);
        if (!insert.changes) return null;
        run('INSERT INTO profiles(user_id,name) VALUES(?,?)', id, name);
        audit(id, 'account.created');
        return id;
      });
    },
    grant(email, role) {
      return atomic(() => {
        const account = byEmail(email);
        if (!account) return false;
        if (account.role !== role) {
          run('UPDATE users SET role=? WHERE id=?', role, account.id);
          run('DELETE FROM sessions WHERE user_id=?', account.id);
          audit(null, 'role.changed.' + role, account.id);
        }
        return true;
      });
    },
    startSession(id, hash, expires) {
      atomic(() => {
        run('DELETE FROM sessions WHERE expires_at<=?', Date.now());
        run('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', hash, id, expires);
        audit(id, 'session.started');
      });
    },
    session(hash, now = Date.now()) {
      return get(`
        SELECT u.id, u.email, u.role, p.name, p.focus
        FROM sessions s JOIN users u ON u.id=s.user_id JOIN profiles p ON p.user_id=u.id
        WHERE s.token_hash=? AND s.expires_at>?
      `, hash, now);
    },
    endSession(id, hash) {
      atomic(() => {
        if (run('DELETE FROM sessions WHERE token_hash=? AND user_id=?', hash, id).changes) {
          audit(id, 'session.ended');
        }
      });
    },
    profile(id, { name, focus }) {
      atomic(() => {
        run('UPDATE profiles SET name=?, focus=? WHERE user_id=?', name, focus, id);
        audit(id, 'profile.updated');
      });
    },
    submit(owner, { domain, category, detail, key, structured = {} }) {
      return atomic(() => {
        const existing = get('SELECT id FROM enquiries WHERE owner_id=? AND submission_key=?', owner, key);
        if (existing) return existing.id;
        const id = randomUUID();
        run('INSERT INTO enquiries(id,owner_id,domain,category,detail,submission_key,structured) VALUES(?,?,?,?,?,?,?)',
          id, owner, domain, category, detail, key, JSON.stringify(structured));
        enqueue('enquiry.received', id, 'received');
        audit(owner, 'enquiry.created', id);
        return id;
      });
    },
    ownedBy: (id, owner) => get('SELECT * FROM enquiries WHERE id=? AND owner_id=?', id, owner),
    accountEnquiries: (owner) => all('SELECT * FROM enquiries WHERE owner_id=? ORDER BY created_at DESC, rowid DESC LIMIT 100', owner),
    queue(domain, status) {
      return all(`SELECT e.*, p.name AS owner_name FROM enquiries e
        JOIN profiles p ON p.user_id=e.owner_id
        WHERE (?='' OR e.domain=?) AND (?='' OR e.status=?)
        ORDER BY e.created_at DESC, e.rowid DESC LIMIT 100`, domain, domain, status, status);
    },
    operatorEnquiry: (id) => get(`SELECT e.*, p.name AS owner_name FROM enquiries e
      JOIN profiles p ON p.user_id=e.owner_id WHERE e.id=?`, id),
    setStatus(actor, id, expected, next) {
      return atomic(() => {
        const row = get('SELECT status, version FROM enquiries WHERE id=?', id);
        if (!row) return 'missing';
        if (row.version !== expected || !transitions[row.status].includes(next)) return 'conflict';
        run('UPDATE enquiries SET status=?, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?', next, id);
        enqueue('enquiry.status-changed', id, next);
        audit(actor, 'enquiry.status.' + next, id);
        return 'updated';
      });
    },
    deliver(limit = 20, now = Date.now()) {
      let delivered = 0;
      // Selection, notification insertion and state updates share one write transaction.
      atomic(() => {
        const jobs = all(`SELECT o.*, e.owner_id FROM outbox o JOIN enquiries e ON e.id=o.enquiry_id
          WHERE o.state='pending' AND o.available_at<=? ORDER BY o.created_at, o.rowid LIMIT ?`, now, limit);
        for (const job of jobs) {
          try {
            const status = labels[JSON.parse(job.payload).status];
            if (!status) throw new Error('Unsupported outbox event');
            const summary = job.type === 'enquiry.received' ? 'Your enquiry was recorded.' : 'Enquiry status changed to ' + status + '.';
            run('INSERT INTO notifications(id,user_id,enquiry_id,summary) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING',
              job.id, job.owner_id, job.enquiry_id, summary);
            run("UPDATE outbox SET state='done', attempts=attempts+1, completed_at=CURRENT_TIMESTAMP WHERE id=?", job.id);
            delivered += 1;
          } catch {
            const attempts = job.attempts + 1;
            run('UPDATE outbox SET state=?, attempts=?, available_at=? WHERE id=?',
              attempts >= 5 ? 'dead' : 'pending', attempts, now + (2 ** attempts) * 1000, job.id);
          }
        }
      });
      return delivered;
    },
    notifications: (id) => all('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC, rowid DESC LIMIT 30', id),
    markNotifications: (id) => run('UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND read_at IS NULL', id),
    auditEntries: () => all('SELECT * FROM audit ORDER BY id DESC LIMIT 100'),
    outboxCounts: () => all('SELECT state, count(*) AS total FROM outbox GROUP BY state ORDER BY state'),
    publishedNotes: () => all("SELECT * FROM notes WHERE state='published' ORDER BY updated_at DESC, slug"),
    note: (slug) => get('SELECT * FROM notes WHERE slug=?', slug),
    notes: () => all('SELECT * FROM notes ORDER BY updated_at DESC, slug'),
    saveNote(actor, { slug, title, body, state, expected }) {
      return atomic(() => {
        const existing = get('SELECT version FROM notes WHERE slug=?', slug);
        if (existing?.version !== expected) return false;
        if (existing) {
          run('UPDATE notes SET title=?, body=?, state=?, version=version+1, updated_at=CURRENT_TIMESTAMP WHERE slug=?',
            title, body, state, slug);
        } else {
          run('INSERT INTO notes(slug,title,body,state) VALUES(?,?,?,?)', slug, title, body, state);
        }
        audit(actor, 'content.' + state, slug);
        return true;
      });
    },
    countPage: (path) => run(`INSERT INTO page_counts(day,path) VALUES(date('now'),?)
      ON CONFLICT(day,path) DO UPDATE SET views=views+1`, path),
    pageCounts: () => all("SELECT path, sum(views) AS total FROM page_counts WHERE day>=date('now','-29 day') GROUP BY path ORDER BY total DESC LIMIT 30")
  };
}
