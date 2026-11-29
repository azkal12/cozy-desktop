// Shared test harness: start the real app in a throw-away profile and drive it over
// the Chrome DevTools Protocol. Set COZY_EXE to test a packaged build
// (e.g. release/win-unpacked/Cozy Desktop.exe); otherwise the source folder runs
// with node_modules' electron.exe.

import { spawn, execSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EXE = process.env.COZY_EXE ? path.resolve(ROOT, process.env.COZY_EXE) : null;
export const ELECTRON = EXE ?? path.join(ROOT, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
let passes = 0;
export const results = [];
export const check = (name, ok, detail = '') => {
  if (ok) passes++;
  else failures++;
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? '  PASS' : '  FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
export const counts = () => ({ passes, failures });
export const step = (t) => console.log(`
== ${t}`);

/* ------------------------------------------------------------------ app control */
let port = 9400 + Math.floor(Math.random() * 200);

export async function launch(profile, { env = {}, args = [], metrics = null, script = null, waitReady = true } = {}) {
  port++;
  const base = [`--user-data=${profile}`, `--remote-debugging-port=${port}`, ...(metrics ? [`--metrics-log=${metrics}`] : []), ...args];
  // `script`: run another Electron main script (e.g. the Lively-like wallpaper host)
  const argv = script ? [script, `--remote-debugging-port=${port}`, ...args] : EXE ? base : ['.', ...base];
  const proc = spawn(script ? path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe') : ELECTRON, argv, {
    cwd: ROOT,
    env: { ...process.env, COZY_TEST: '1', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  proc.stdout.on('data', (d) => (log += d));
  proc.stderr.on('data', (d) => (log += d));
  const exited = new Promise((r) => proc.on('exit', r));

  return connect({ proc, port, exited, log: () => log, waitReady });
}

/** Reconnect to a process whose window was closed and opened again (tray). */
export function reattach(app) {
  return connect({ proc: app.proc, port: app.port, exited: app.exited, log: app.log, waitReady: true });
}

async function connect({ proc, port, exited, log: getLog, waitReady }) {

  let target;
  for (let i = 0; i < 400 && !target; i++) { // up to 60 s (the portable exe unpacks itself first)
    await sleep(150);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && !t.url.startsWith('devtools:'));
    } catch {
      /* not up yet */
    }
  }
  if (!target) throw new Error('app did not start: ' + getLog());

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
    if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning'))
      consoleErrors.push(msg.params.type + ': ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') consoleErrors.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url ?? ''));
    if (msg.id && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const n = ++id;
      waiting.set(n, resolve);
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  const consoleErrors = [];
  // Browser.* commands (window bounds) live on the browser-level target
  let browserWs = null;
  let bid = 0;
  const bwait = new Map();
  const browser = async (method, params = {}) => {
    if (!browserWs) {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      browserWs = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r, j) => {
        browserWs.onopen = r;
        browserWs.onerror = j;
      });
      browserWs.onmessage = (m) => {
        const msg = JSON.parse(m.data);
        if (msg.id && bwait.has(msg.id)) {
          bwait.get(msg.id)(msg);
          bwait.delete(msg.id);
        }
      };
    }
    return new Promise((resolve) => {
      const n = ++bid;
      bwait.set(n, resolve);
      browserWs.send(JSON.stringify({ id: n, method, params }));
    });
  };
  const app = {
    browser,
    targetId: target.id,
    proc,
    port,
    consoleErrors,
    exited,
    log: getLog,
    send,
    async ev(expression, timeout = 30000) {
      const res = await Promise.race([
        send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
        sleep(timeout).then(() => {
          throw new Error('evaluate timed out: ' + expression.slice(0, 120));
        }),
      ]);
      if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description ?? JSON.stringify(res.result.exceptionDetails));
      return res.result?.result?.value;
    },
    async ready() {
      for (let i = 0; i < 100; i++) {
        try {
          if (await app.ev(`!!document.querySelector('[data-widget="todo"], [data-widget="greeting"]') && document.readyState === 'complete'`)) {
            await app.ev(HELPERS);
            await sleep(900); // entrance animations
            return;
          }
        } catch {
          /* page reloading */
        }
        await sleep(150);
      }
      throw new Error('app UI did not become ready');
    },
    /** Close like a user (window close → final flush) and wait for the process to end. */
    async quit() {
      send('Runtime.evaluate', { expression: 'setTimeout(() => window.close(), 50); true' });
      const t = await Promise.race([exited.then(() => 'exit'), sleep(15000).then(() => 'timeout')]);
      if (t === 'timeout') throw new Error('app did not quit');
      ws.close();
      browserWs?.close();
      await sleep(400);
    },
    /** Hard kill (simulates a crash / power loss of the app process). */
    async kill() {
      if (process.platform === 'win32') execSync(`taskkill /F /T /PID ${proc.pid}`, { stdio: 'ignore' });
      else proc.kill('SIGKILL');
      await exited;
      ws.close();
      await sleep(600);
    },
  };
  await send('Runtime.enable');
  await send('Log.enable');
  if (waitReady) await app.ready();
  else await app.ev(HELPERS).catch(() => undefined);
  return app;
}

// helpers injected into the page (UI driving the same way a user would)
export const HELPERS = `
window.__t = {
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  buttons: (root = document) => [...root.querySelectorAll('button, [role="tab"], [role="button"]')],
  btn(text, root = document) {
    return this.buttons(root).find((b) => b.textContent.replace(/\\s+/g, ' ').trim().includes(text));
  },
  click(text, root = document) {
    const b = this.btn(text, root);
    if (!b) throw new Error('button not found: ' + text);
    b.click();
  },
  nav(label) {
    const b = [...document.querySelectorAll('nav[aria-label="Navigasi utama"] button')].find((x) => x.textContent.includes(label));
    if (!b) throw new Error('nav not found: ' + label);
    b.click();
  },
  type(el, value) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) throw new Error('input not found');
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  },
  dialog: () => [...document.querySelectorAll('[role="dialog"]')].pop(), // newest (a closing one may still animate out)
  esc() {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  },
  async waitFor(fn, ms = 6000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try { const v = fn(); if (v) return v; } catch {}
      await this.sleep(60);
    }
    throw new Error('timeout waiting for ' + fn);
  },
  text: () => document.body.innerText,
};
true;
`;

/* ------------------------------------------------------------------ db helpers */
export function readDb(profile) {
  const db = new DatabaseSync(path.join(profile, 'cozy.db'), { readOnly: true });
  const rows = db.prepare('SELECT key, value FROM kv').all();
  db.close();
  return Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]));
}
export const snapshots = (profile) => (fs.existsSync(path.join(profile, 'backups')) ? fs.readdirSync(path.join(profile, 'backups')).filter((n) => n.endsWith('.json')) : []);

