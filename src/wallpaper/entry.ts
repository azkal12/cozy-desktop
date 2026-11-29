// Cozy Desktop — Lively wallpaper entry.
//
// The wallpaper is the same React app as the window. Lively's web player keeps no
// storage between sessions, so the data comes from the Cozy Desktop app over a local
// bridge (http://127.0.0.1, secret token) — the very same SQLite database the window
// uses. Until the app answers, a small "waiting" card is shown; nothing is ever
// stored in throw-away browser storage.

import type { Bridge, ExternalChange } from '../lib/storage';
import { setBridge } from '../lib/storage';
import { setOutOfSight } from '../lib/activity';
import { setWallpaperOptions, type Motion } from './options';
import './waiting.css';

type Cfg = { url: string; token: string };
declare global {
  interface Window {
    COZY_BRIDGE?: Cfg;
    livelyPropertyListener?: (name: string, val: unknown) => void;
    livelyWallpaperPlaybackChanged?: (data: string) => void;
  }
}

const DEFAULT_URL = 'http://127.0.0.1:47821';
const client = 'wp-' + Math.random().toString(36).slice(2, 10);

/* ================================================================ Lively hooks (defined at load) */
// Lively calls these once at start-up and on every change in its Customise panel.
type LivelyProps = { theme?: number; ambience?: number; showCat?: boolean; motion?: number; sound?: boolean; bottomInset?: number; openApp?: unknown };
const livelyProps: LivelyProps = {};
let onLivelyShared: ((p: LivelyProps) => void) | null = null; // set once the app runs

window.livelyPropertyListener = (name, val) => {
  (livelyProps as Record<string, unknown>)[name] = val;
  if (name === 'showCat') setWallpaperOptions({ showCat: !!val });
  if (name === 'sound') setWallpaperOptions({ sound: !!val });
  if (name === 'bottomInset') setWallpaperOptions({ bottomInset: Math.max(0, Math.min(200, Number(val) || 0)) });
  if (name === 'motion') setWallpaperOptions({ motion: (['penuh', 'hemat', 'minimal'] as Motion[])[Number(val)] ?? 'penuh' });
  if (name === 'openApp') void showApp();
  if (name === 'theme' || name === 'ambience') onLivelyShared?.(livelyProps);
};

// "--pause-event true" in LivelyInfo.json: Lively tells us when the wallpaper is paused
// (fullscreen game, maximised window, …). JavaScript keeps running, so we stop all
// animations ourselves; timers are timestamp based and stay correct.
window.livelyWallpaperPlaybackChanged = (data) => {
  try {
    setOutOfSight(!!JSON.parse(data).IsPaused);
  } catch {
    /* ignore malformed data */
  }
};

/* ================================================================ HTTP bridge */
let cfg: Cfg | null = window.COZY_BRIDGE ?? null;

async function call(path: string, body?: unknown, keepalive = false) {
  const res = await fetch(cfg!.url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Cozy-Token': cfg!.token, 'X-Cozy-Client': client },
    body: body === undefined ? undefined : JSON.stringify(body),
    keepalive,
    cache: 'no-store',
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `HTTP ${res.status}`), { status: res.status });
  return out;
}

function showApp(panel = '') {
  return cfg ? call('/api/show' + (panel ? `?panel=${encodeURIComponent(panel)}` : ''), {}).catch(() => undefined) : Promise.resolve();
}

const unsupported = () => Promise.reject(new Error('Fitur ini ada di aplikasi Cozy Desktop.'));

function httpBridge(loaded: { data: Record<string, string>; meta: Record<string, string>; file: string; recovered: string | null }): Bridge {
  let source: EventSource | null = null;
  return {
    kind: 'wallpaper',
    load: () => loaded,
    apply: (c) => call('/api/apply', c),
    // page is closing (Lively reload/close): fire-and-forget, the browser finishes it
    applySync: (c) => {
      void call('/api/apply', c, true).catch(() => undefined);
      return { at: Date.now() };
    },
    replaceAll: unsupported,
    setMeta: (k, v) => call('/api/meta', { key: k, value: v }),
    onExternalChange: (cb: (c: ExternalChange) => void) => {
      let broken = false;
      const open = () => {
        source = new EventSource(`${cfg!.url}/api/events?token=${encodeURIComponent(cfg!.token)}&client=${client}`);
        source.onmessage = async (m) => {
          const msg = JSON.parse(m.data);
          if (msg.type === 'hello' && broken) {
            // reconnected after the app was closed: catch up on anything changed meanwhile
            broken = false;
            try {
              const fresh = await call('/api/load');
              cb({ type: 'changes', set: fresh.data, del: Object.keys(loaded.data).filter((k) => !(k in fresh.data)) });
              loaded = fresh;
            } catch {
              /* next reconnect will try again */
            }
          }
          if (msg.type === 'changes' || msg.type === 'reload') cb(msg);
        };
        source.onerror = () => {
          broken = true; // EventSource reconnects by itself
        };
      };
      open();
      return () => source?.close();
    },
    showApp,
    snapshots: unsupported,
    hasSnapshotToday: () => Promise.resolve({ has: true }),
    writeSnapshot: unsupported,
    readSnapshot: unsupported,
    openBackupFolder: () => showApp('settings-data'),
    exportBackup: unsupported,
    pickBackup: unsupported,
    getStartup: () => Promise.resolve({ supported: false, on: false }),
    setStartup: unsupported,
    setTitleBar: () => Promise.resolve(),
    appInfo: unsupported,
  };
}

/* ================================================================ waiting card */
const root = document.getElementById('root')!;
function waiting(title: string, lines: string[], tone: 'wait' | 'ask' | 'error' = 'wait') {
  root.innerHTML = `
    <div class="cozy-wait cozy-wait-${tone}">
      <div class="cozy-wait-card">
        <div class="cozy-wait-tape"></div>
        <div class="cozy-wait-cat" aria-hidden="true">${CAT_SVG}</div>
        <h1>${title}</h1>
        ${lines.map((l) => `<p>${l}</p>`).join('')}
      </div>
    </div>`;
}

const CAT_SVG = `<svg viewBox="-100 -110 200 200" width="96" height="96"><path d="M-78 -20 L-70 -96 L-22 -62 Z" fill="#E3894D"/><path d="M78 -20 L70 -96 L22 -62 Z" fill="#E3894D"/><ellipse cx="0" cy="0" rx="88" ry="74" fill="#F6B27A"/><ellipse cx="0" cy="26" rx="40" ry="30" fill="#FFF3E0"/><path d="M-44 -4 Q-32 6 -20 -4" fill="none" stroke="#4A3626" stroke-width="6" stroke-linecap="round"/><path d="M20 -4 Q32 6 44 -4" fill="none" stroke="#4A3626" stroke-width="6" stroke-linecap="round"/><path d="M-8 14 L8 14 L0 23 Z" fill="#E58F8A"/></svg>`;

/** Folder of this wallpaper on disk (Lively loads it as a local file). */
function ownFolder(): string | null {
  if (location.protocol !== 'file:') return null;
  const p = decodeURIComponent(location.pathname).replace(/^\/([A-Za-z]:)/, '$1');
  return p.slice(0, p.lastIndexOf('/')).replace(/\//g, '\\');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function reachable(url: string) {
  try {
    const r = await fetch(url + '/api/ping', { cache: 'no-store' });
    const j = await r.json();
    return j.app === 'cozy-desktop';
  } catch {
    return false;
  }
}

const NOT_RUNNING = [
  'Wallpaper ini memakai data dari aplikasi <b>Cozy Desktop</b>, jadi aplikasinya perlu berjalan (boleh di tray).',
  'Buka Cozy Desktop → Settings → <b>Wallpaper</b> → nyalakan <b>Mode wallpaper</b>.',
  '<small>Menyambung otomatis begitu aplikasi siap…</small>',
];

/** No token yet (generic export folder): ask the app for access; the user approves there. */
async function pair(url: string): Promise<void> {
  const folder = ownFolder(); // null inside Lively (served from a virtual https://….localhost host)
  let id: string | null = null;
  for (;;) {
    if (!(await reachable(url))) {
      waiting('Menunggu Cozy Desktop…', NOT_RUNNING);
      id = null;
      await sleep(3000);
      continue;
    }
    if (!id) {
      try {
        const r = await fetch(url + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder: folder ?? null }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        id = j.id;
      } catch (err) {
        waiting('Tidak bisa terhubung', [String((err as Error).message), '<small>Mencoba lagi…</small>'], 'error');
        await sleep(5000);
        continue;
      }
    }
    waiting('Izinkan wallpaper ini?', ['Buka jendela <b>Cozy Desktop</b> dan klik <b>Izinkan</b> supaya wallpaper bisa memakai datamu.'], 'ask');
    const st = await fetch(`${url}/api/pair/status?id=${id}`, { cache: 'no-store' })
      .then((r) => r.json())
      .catch(() => ({ state: 'unknown' }));
    if (st.state === 'approved') {
      // the key is now also saved next to this wallpaper for the next start; use it right away
      if (st.token) {
        cfg = { url: st.url || url, token: st.token };
        window.COZY_BRIDGE = cfg;
        return start();
      }
      location.reload();
      return;
    }
    if (st.state === 'denied') {
      waiting('Akses ditolak', ['Wallpaper ini tidak diberi akses ke data Cozy Desktop.', '<small>Muat ulang wallpaper di Lively untuk meminta lagi.</small>'], 'error');
      return;
    }
    if (st.state === 'unknown') id = null; // the app restarted: ask again
    await sleep(2000);
  }
}

async function start(): Promise<void> {
  document.documentElement.dataset.wallpaper = '';
  if (!cfg || !cfg.token) return pair(cfg?.url || DEFAULT_URL); // no key yet: ask the app for access
  for (let attempt = 0; ; attempt++) {
    try {
      const loaded = await call('/api/load');
      setBridge(httpBridge(loaded));
      const { boot } = await import('../boot');
      boot();
      const { connectLivelyProps } = await import('./livelyShared');
      onLivelyShared = connectLivelyProps;
      connectLivelyProps(livelyProps);
      return;
    } catch (err) {
      if ((err as { status?: number }).status === 401) {
        // token from another installation (e.g. a copied folder): pair again
        cfg = { url: cfg.url, token: '' };
        window.COZY_BRIDGE = undefined;
        return pair(cfg.url);
      }
      waiting('Menunggu Cozy Desktop…', NOT_RUNNING);
      await sleep(Math.min(5000, 1500 + attempt * 500));
    }
  }
}

void start();
