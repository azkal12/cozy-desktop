// Cozy Desktop — local data bridge for the Lively wallpaper (main process).
//
// Lively's web player keeps storage in memory only (wiped when Lively closes), so the
// wallpaper cannot keep its own data. Instead it talks to this tiny HTTP server, which
// reads/writes the SAME SQLite database as the app window. Changes are pushed both ways
// (Server-Sent Events to the wallpaper, IPC to the app window), so both stay in sync.
//
// Safety:
//  - listens on 127.0.0.1 only (never reachable from the network);
//  - every data request needs the secret token (header, or query for the event stream);
//  - the Host header must be 127.0.0.1/localhost (blocks DNS-rebinding tricks);
//  - a wallpaper folder only receives the token after the user approves it in the app,
//    or when the app itself writes the wallpaper folder.

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { writeAtomic } = require('./db');

const API = 1;
const DEFAULT_PORT = 47821;
const MAX_BODY = 25 * 1024 * 1024;

function createBridge({ db, userData, onChange, onPairRequest, onShowApp, findWallpaperFolders }) {
  const cfgFile = path.join(userData, 'bridge.json');
  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  } catch {
    cfg = null;
  }
  if (!cfg || typeof cfg.token !== 'string' || cfg.token.length < 32) {
    cfg = { port: DEFAULT_PORT, token: crypto.randomBytes(24).toString('hex') };
    writeAtomic(cfgFile, JSON.stringify(cfg));
  }
  // automated tests use their own port so they never collide with the user's app
  if (process.env.COZY_TEST === '1' && process.env.COZY_BRIDGE_PORT) cfg = { ...cfg, port: Number(process.env.COZY_BRIDGE_PORT) };

  let server = null;
  let status = { running: false, port: cfg.port, error: null, clients: 0, lastSeen: null };
  const streams = new Map(); // client id → response
  const pairs = new Map(); // id → { folder, state: 'pending'|'approved'|'denied', at }

  const tokenOk = (t) => typeof t === 'string' && t.length === cfg.token.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(cfg.token));

  const send = (res, code, body, extra = {}) => {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...cors(res.req),
      ...extra,
    });
    res.end(JSON.stringify(body));
  };

  // Who may read the answers: Lively's WebView2 serves a local wallpaper from a virtual
  // host https://<hash>.localhost (*.localhost always means this computer); a plain local
  // file page sends Origin "null". The token is still required for every data request.
  function cors(req) {
    const origin = req.headers.origin;
    if (!origin) return {};
    if (origin === 'null' || origin === 'file://' || /^https?:\/\/(127\.0\.0\.1|localhost|[a-z0-9-]+\.localhost)(:\d+)?$/i.test(origin)) {
      return {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'content-type, x-cozy-token, x-cozy-client',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
      };
    }
    return {};
  }

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(new Error('body too large'));
          req.destroy();
        } else chunks.push(c);
      });
      req.on('end', () => {
        try {
          resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
        } catch {
          reject(new Error('invalid JSON'));
        }
      });
      req.on('error', reject);
    });

  /** Push a change to every wallpaper except the one that made it. */
  function broadcast(changes, exceptClient) {
    const payload = `data: ${JSON.stringify({ type: 'changes', ...changes, from: exceptClient || 'app' })}\n\n`;
    for (const [id, res] of streams) if (id !== exceptClient) res.write(payload);
  }

  // automated tests: log every request (method, path, origin, headers asked for)
  const debugLog = process.env.COZY_TEST === '1' ? path.join(userData, 'bridge-requests.log') : null;

  async function handle(req, res) {
    if (debugLog) {
      res.on('finish', () =>
        fs.appendFile(debugLog, `${new Date().toISOString()} ${req.method} ${req.url.replace(/token=[^&]+/, 'token=…')} origin=${req.headers.origin} acrh=${req.headers['access-control-request-headers'] || ''} pna=${req.headers['access-control-request-private-network'] || ''} -> ${res.statusCode}
`, () => {}),
      );
    }
    const url = new URL(req.url, `http://127.0.0.1:${cfg.port}`);
    const host = (req.headers.host || '').toLowerCase();
    if (host !== `127.0.0.1:${cfg.port}` && host !== `localhost:${cfg.port}`) return send(res, 421, { error: 'bad host' });
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors(req));
      return res.end();
    }
    const p = url.pathname;

    // ---- no token needed ----
    if (p === '/api/ping') return send(res, 200, { app: 'cozy-desktop', api: API, pairing: true });
    if (p === '/api/pair' && req.method === 'POST') {
      const { folder } = await readBody(req);
      // a local-file page knows its folder; inside Lively (virtual https://….localhost host)
      // it does not — then every Cozy wallpaper in Lively's library gets the key on approval
      let target = null;
      if (folder) {
        const check = validFolder(folder);
        if (!check.ok) return send(res, 400, { error: check.error });
        target = check.folder;
      }
      for (const [pid, v] of pairs) if (v.folder === target && v.state === 'pending') return send(res, 200, { id: pid, state: 'pending' });
      const id = crypto.randomBytes(8).toString('hex');
      pairs.set(id, { folder: target, state: 'pending', at: Date.now() });
      onPairRequest && onPairRequest({ id, folder: target });
      return send(res, 200, { id, state: 'pending' });
    }
    if (p === '/api/pair/status') {
      const v = pairs.get(url.searchParams.get('id') || '');
      // the requester (who alone knows this one-time id) may take the key once approved
      return send(res, 200, v && v.state === 'approved' ? { state: 'approved', url: `http://127.0.0.1:${cfg.port}`, token: cfg.token } : { state: v ? v.state : 'unknown' });
    }

    // ---- token required ----
    const token = req.headers['x-cozy-token'] || url.searchParams.get('token');
    if (!tokenOk(token)) return send(res, 401, { error: 'unauthorized' });
    const client = String(req.headers['x-cozy-client'] || url.searchParams.get('client') || 'wallpaper').slice(0, 64);
    status.lastSeen = Date.now();

    if (p === '/api/load') {
      const { data, meta } = db.loadAll();
      return send(res, 200, { data, meta, file: db.file, recovered: db.recovered, api: API });
    }
    if (p === '/api/apply' && req.method === 'POST') {
      const changes = await readBody(req);
      const out = db.apply({ set: changes.set || {}, del: changes.del || [] });
      broadcast({ set: changes.set || {}, del: changes.del || [] }, client);
      onChange && onChange({ set: changes.set || {}, del: changes.del || [] });
      return send(res, 200, out);
    }
    if (p === '/api/meta' && req.method === 'POST') {
      const { key, value } = await readBody(req);
      if (!/^[\w.-]{1,60}$/.test(key || '')) return send(res, 400, { error: 'bad key' });
      db.setMeta(key, String(value));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/show' && req.method === 'POST') {
      onShowApp && onShowApp(url.searchParams.get('panel') || '');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...cors(req) });
      res.write(`data: ${JSON.stringify({ type: 'hello', api: API })}\n\n`);
      streams.set(client, res);
      status.clients = streams.size;
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => {
        clearInterval(ping);
        if (streams.get(client) === res) streams.delete(client);
        status.clients = streams.size;
      });
      return;
    }
    return send(res, 404, { error: 'not found' });
  }

  /** A folder may get the token only if it is really a Cozy wallpaper folder. */
  function validFolder(folder) {
    if (typeof folder !== 'string' || folder.length > 400) return { ok: false, error: 'bad folder' };
    const abs = path.resolve(folder);
    if (!fs.existsSync(path.join(abs, 'LivelyInfo.json')) || !fs.existsSync(path.join(abs, 'cozy-wallpaper.json'))) {
      return { ok: false, error: 'not a Cozy Desktop wallpaper folder' };
    }
    return { ok: true, folder: abs };
  }

  /** Write the connection settings into a wallpaper folder (after approval). */
  function writeConfig(folder) {
    const js = `// Written by Cozy Desktop — connects this wallpaper to the app's data. Keep private.\nwindow.COZY_BRIDGE = ${JSON.stringify({ url: `http://127.0.0.1:${cfg.port}`, token: cfg.token })};\n`;
    writeAtomic(path.join(folder, 'bridge-config.js'), js);
  }

  function resolvePair(id, approve) {
    const v = pairs.get(id);
    if (!v || v.state !== 'pending') return false;
    if (approve) {
      // keep the key next to the wallpaper so it connects by itself after every restart
      const folders = v.folder ? [v.folder] : findWallpaperFolders ? findWallpaperFolders() : [];
      for (const f of folders) {
        try {
          writeConfig(f);
        } catch (err) {
          console.error('[bridge] could not write key to', f, err.message);
        }
      }
      v.written = folders;
      v.state = 'approved';
    } else v.state = 'denied';
    return true;
  }

  function start() {
    if (server) return Promise.resolve(status);
    return new Promise((resolve) => {
      server = http.createServer((req, res) => {
        handle(req, res).catch((err) => {
          console.error('[bridge]', err.message);
          if (!res.headersSent) send(res, 500, { error: err.message });
          else res.end();
        });
      });
      server.keepAliveTimeout = 5000;
      server.on('error', (err) => {
        status = { ...status, running: false, error: err.code === 'EADDRINUSE' ? `Port ${cfg.port} sudah dipakai program lain.` : err.message };
        server = null;
        resolve(status);
      });
      server.listen(cfg.port, '127.0.0.1', () => {
        status = { ...status, running: true, error: null };
        resolve(status);
      });
    });
  }

  function stop() {
    for (const res of streams.values()) res.end();
    streams.clear();
    status = { ...status, running: false, clients: 0 };
    if (!server) return Promise.resolve(status);
    return new Promise((resolve) => server.close(() => ((server = null), resolve(status))));
  }

  return {
    start,
    stop,
    status: () => ({
      ...status,
      port: cfg.port,
      pending: [...pairs].filter(([, v]) => v.state === 'pending').map(([id, v]) => ({ id, folder: v.folder, livelyFolders: v.folder ? [] : findWallpaperFolders ? findWallpaperFolders() : [] })),
    }),
    broadcast, // app-window writes → wallpapers
    writeConfig,
    resolvePair,
    validFolder,
    config: () => ({ url: `http://127.0.0.1:${cfg.port}`, token: cfg.token }),
  };
}

module.exports = { createBridge, DEFAULT_PORT };
