// Cozy Desktop — local database (main process).
//
// All app data lives in one SQLite file (userData/cozy.db) using Electron's
// built-in node:sqlite, so there is no native module to build and no server.
// The renderer keeps an in-memory copy for instant reads and sends batched
// changes here; every batch is written in one transaction (all or nothing).
//
// Automatic JSON snapshots (userData/backups) are a second safety net that does
// not depend on the database file at all.

const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DB_SCHEMA = 1;
const KEY_RE = /^cozy\.[\w.:-]{1,120}$/;
const MAX_VALUE = 5 * 1024 * 1024;

function openDatabase(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'cozy.db');
  let recovered = null;

  const tryOpen = () => {
    const db = new DatabaseSync(file);
    try {
      // WAL + FULL sync: a committed write survives a crash or power loss
      db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 3000;');
      db.exec(`
        CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
      const check = db.prepare('PRAGMA quick_check').get();
      if (Object.values(check)[0] !== 'ok') throw new Error('database integrity check failed');
      return db;
    } catch (err) {
      try {
        db.close();
      } catch {
        /* ignore */
      }
      throw err;
    }
  };

  let db;
  try {
    db = tryOpen();
  } catch (err) {
    // never delete a damaged file: move it aside so it can still be inspected/rescued
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    recovered = `${file}.rusak-${stamp}`;
    for (const ext of ['', '-wal', '-shm']) {
      if (fs.existsSync(file + ext)) fs.renameSync(file + ext, recovered + ext);
    }
    console.error('[db] could not open database, started a fresh one:', err.message);
    db = tryOpen();
  }

  const getMeta = db.prepare('SELECT value FROM meta WHERE key = ?');
  const putMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const put = db.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at');
  const del = db.prepare('DELETE FROM kv WHERE key = ?');
  const all = db.prepare('SELECT key, value FROM kv');
  const one = db.prepare('SELECT value FROM kv WHERE key = ?');

  if (!getMeta.get('schema_version')) putMeta.run('schema_version', String(DB_SCHEMA));
  if (!getMeta.get('created_at')) putMeta.run('created_at', String(Date.now()));

  const tx = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      db.exec('COMMIT');
      return out;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw err;
    }
  };

  const validate = (key, value) => {
    if (!KEY_RE.test(key)) throw new Error(`invalid key: ${key}`);
    if (typeof value !== 'string') throw new Error(`invalid value for ${key}`);
    if (value.length > MAX_VALUE) throw new Error(`value too large for ${key}`);
    JSON.parse(value); // only well-formed JSON is ever stored
  };

  return {
    file,
    recovered,
    loadAll() {
      const data = {};
      for (const row of all.all()) data[row.key] = row.value;
      const meta = {};
      for (const row of db.prepare('SELECT key, value FROM meta').all()) meta[row.key] = row.value;
      return { data, meta };
    },
    get(key) {
      const row = one.get(key);
      return row ? row.value : null;
    },
    /** changes: { set: {key: json}, del: [key] } — one transaction */
    apply(changes) {
      const set = Object.entries(changes.set || {});
      const dels = changes.del || [];
      for (const [k, v] of set) validate(k, v);
      const now = Date.now();
      tx(() => {
        for (const [k, v] of set) put.run(k, v, now);
        for (const k of dels) del.run(k);
        putMeta.run('last_write', String(now));
      });
      return { at: now };
    },
    /** Replace every stored value (import / restore) — one transaction. */
    replaceAll(data) {
      const entries = Object.entries(data);
      for (const [k, v] of entries) validate(k, v);
      const now = Date.now();
      tx(() => {
        db.exec('DELETE FROM kv');
        for (const [k, v] of entries) put.run(k, v, now);
        putMeta.run('last_write', String(now));
        putMeta.run('last_replace', String(now));
      });
      return { at: now, count: entries.length };
    },
    setMeta(key, value) {
      putMeta.run(key, String(value));
    },
    getMeta(key) {
      const row = getMeta.get(key);
      return row ? row.value : null;
    },
    close() {
      try {
        db.close();
      } catch {
        /* ignore */
      }
    },
  };
}

/* ------------------------------------------------------------------ snapshots */

const SNAP_RE = /^(\d{4}-\d{2}-\d{2})_(\d{6})_([a-z-]{3,30})\.json$/;
const KEEP = { harian: 14, other: 12 };

function snapshotStore(dir) {
  const folder = path.join(dir, 'backups');
  fs.mkdirSync(folder, { recursive: true });

  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d = new Date()) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

  const list = () =>
    fs
      .readdirSync(folder)
      .filter((n) => SNAP_RE.test(n))
      .map((name) => {
        const [, date, , kind] = name.match(SNAP_RE);
        const st = fs.statSync(path.join(folder, name));
        let summary = null;
        let createdAt = null;
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
          summary = parsed.summary ?? null;
          createdAt = parsed.createdAt ?? null;
        } catch {
          /* unreadable snapshot: still listed, import will report it */
        }
        return { name, date, kind, size: st.size, mtime: st.mtimeMs, summary, createdAt };
      })
      .sort((a, b) => b.name.localeCompare(a.name));

  const prune = () => {
    const items = list();
    const daily = items.filter((i) => i.kind === 'harian').slice(KEEP.harian);
    const other = items.filter((i) => i.kind !== 'harian').slice(KEEP.other);
    for (const i of [...daily, ...other]) fs.rmSync(path.join(folder, i.name), { force: true });
  };

  return {
    folder,
    list,
    hasToday(kind) {
      const d = new Date();
      const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return list().some((i) => i.kind === kind && i.date === today);
    },
    write(kind, text) {
      if (!/^[a-z-]{3,30}$/.test(kind)) throw new Error('invalid snapshot kind');
      JSON.parse(text);
      const name = `${stamp()}_${kind}.json`;
      writeAtomic(path.join(folder, name), text);
      prune();
      return name;
    },
    read(name) {
      if (!SNAP_RE.test(name)) throw new Error('invalid snapshot name');
      return fs.readFileSync(path.join(folder, name), 'utf8');
    },
  };
}

/** Write to a temp file then rename, so a crash never leaves a half-written file. */
function writeAtomic(file, text) {
  const tmp = `${file}.tmp-${process.pid}`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

module.exports = { openDatabase, snapshotStore, writeAtomic };
