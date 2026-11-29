import { useCallback, useRef, useSyncExternalStore } from 'react';

/**
 * Shared key/value store for all app data.
 *
 * Reads are synchronous from an in-memory copy (every component using the same key
 * sees the same value and re-renders on change). Writes are auto-saved:
 *  - in the desktop app → batched (at most every ≈300 ms) into the SQLite database in the main
 *    process, one transaction per batch, with retry on failure and a synchronous
 *    final flush when the window closes;
 *  - in a plain browser (vite dev) → localStorage.
 *
 * Old localStorage data (Phase 1–5) is imported into the database once and left in
 * place untouched, so nothing is ever lost by the upgrade.
 */

type Changes = { set: Record<string, string>; del: string[] };
type LoadResult = { data: Record<string, string>; meta: Record<string, string>; file: string; recovered: string | null };

export type SnapshotInfo = {
  name: string;
  date: string;
  kind: string;
  size: number;
  mtime: number;
  summary: Record<string, number | string> | null;
  createdAt: string | null;
};

export type Bridge = {
  /** 'app' = Electron window (preload); 'wallpaper' = Lively page talking to the app over HTTP */
  kind: 'app' | 'wallpaper';
  load: () => LoadResult;
  onExternalChange?: (cb: (c: ExternalChange) => void) => () => void;
  showApp?: (panel?: string) => Promise<unknown>;
  apply: (c: Changes) => Promise<{ at: number }>;
  applySync: (c: Changes) => { at: number };
  replaceAll: (data: Record<string, string>) => Promise<{ at: number; count: number }>;
  setMeta: (k: string, v: string) => Promise<unknown>;
  snapshots: () => Promise<{ items: SnapshotInfo[]; folder: string }>;
  hasSnapshotToday: (kind: string) => Promise<{ has: boolean }>;
  writeSnapshot: (kind: string, text: string) => Promise<{ name: string }>;
  readSnapshot: (name: string) => Promise<{ text: string }>;
  openBackupFolder: () => Promise<unknown>;
  exportBackup: (text: string, name: string) => Promise<{ canceled?: boolean; path?: string }>;
  pickBackup: () => Promise<{ canceled?: boolean; name?: string; text?: string }>;
  getStartup: () => Promise<{ supported: boolean; on: boolean }>;
  setStartup: (on: boolean) => Promise<{ on: boolean }>;
  setTitleBar: (color: string, symbol: string) => Promise<unknown>;
  appInfo: () => Promise<{ version: string; packaged: boolean; userData: string; electron: string }>;
  wallpaper?: {
    status: () => Promise<WallpaperStatus>;
    resolvePair: (id: string, approve: boolean) => Promise<{ ok: boolean }>;
    prepare: () => Promise<{ folder: string; zip: string }>;
    applyLively: (folder?: string) => Promise<{ ok: boolean; error?: string }>;
    openFolder: (folder?: string) => Promise<unknown>;
    onPairRequest: (cb: (r: { id: string; folder: string }) => void) => () => void;
  };
  desktop?: {
    get: () => Promise<DesktopState>;
    set: (patch: Partial<DesktopPrefs>) => Promise<DesktopState>;
    setFullscreen: (on: boolean) => Promise<DesktopState>;
    resetWindow: () => Promise<DesktopState>;
    onChange: (cb: (s: DesktopState) => void) => () => void;
  };
};

export type DesktopPrefs = { alwaysOnTop: boolean; minimizeToTray: boolean; closeToTray: boolean; startInTray: boolean; wallpaperBridge: boolean };
export type ExternalChange = { type?: 'changes' | 'reload'; set?: Record<string, string>; del?: string[] };
export type WallpaperStatus = {
  running: boolean;
  enabled: boolean;
  port: number;
  error: string | null;
  clients: number;
  lastSeen: number | null;
  pending: Array<{ id: string; folder: string | null; livelyFolders: string[] }>;
  lively: { kind: 'store' | 'installer' } | null;
  folder: string;
};
export type DesktopState = { prefs: DesktopPrefs; fullscreen: boolean; maximized: boolean; onTop: boolean; visible: boolean; minimized: boolean; tray: boolean };

// a live binding: the wallpaper entry installs its HTTP bridge before the app boots
export let bridge: Bridge | undefined = (window as unknown as { cozyDB?: Bridge }).cozyDB;
export function setBridge(b: Bridge) {
  bridge = b;
}
export const isWallpaper = () => bridge?.kind === 'wallpaper';

const PREFIX = 'cozy.';
const FLUSH_MS = 300;
const RETRY_MS = 3000;

const raw = new Map<string, string>(); // persisted JSON text per key
const cache = new Map<string, unknown>(); // parsed values
const listeners = new Map<string, Set<() => void>>();
let pending: Changes = { set: {}, del: [] };
let flushTimer = 0;
let frozen = false; // after replaceAll: ignore further writes until reload

/* ------------------------------------------------------------------ status (for the UI) */
export type StorageStatus = {
  backend: 'sqlite' | 'localStorage';
  state: 'saved' | 'saving' | 'error';
  lastSaved: number | null;
  error: string | null;
  file: string | null;
  recovered: string | null;
  importedLegacy: number; // keys imported from localStorage on first run
};

let status: StorageStatus = {
  backend: bridge ? 'sqlite' : 'localStorage',
  state: 'saved',
  lastSaved: null,
  error: null,
  file: null,
  recovered: null,
  importedLegacy: 0,
};
const statusListeners = new Set<() => void>();
const setStatus = (p: Partial<StorageStatus>) => {
  status = { ...status, ...p };
  statusListeners.forEach((fn) => fn());
};
export const useStorageStatus = () =>
  useSyncExternalStore(
    (fn) => {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    },
    () => status,
  );

/* ------------------------------------------------------------------ startup */
function legacyLocalStorage(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const v = localStorage.getItem(k);
      if (v === null) continue;
      try {
        JSON.parse(v);
        out[k] = v;
      } catch {
        /* skip a corrupt legacy value */
      }
    }
  } catch {
    /* localStorage unavailable */
  }
  return out;
}

/** Load everything before the first render. Never throws. */
export function initStorage() {
  status = { ...status, backend: bridge ? 'sqlite' : 'localStorage' };
  if (!bridge) {
    for (const [k, v] of Object.entries(legacyLocalStorage())) raw.set(k, v);
    return;
  }
  try {
    const res = bridge.load();
    for (const [k, v] of Object.entries(res.data)) raw.set(k, v);
    setStatus({ file: res.file, recovered: res.recovered, lastSaved: Number(res.meta.last_write) || null });

    // first start with the database: bring over data saved by earlier versions
    if (res.meta.imported_local_storage !== '1') {
      const legacy = legacyLocalStorage();
      const set: Record<string, string> = {};
      for (const [k, v] of Object.entries(legacy)) {
        if (!raw.has(k)) {
          raw.set(k, v);
          set[k] = v;
        }
      }
      if (Object.keys(set).length) bridge.applySync({ set, del: [] });
      // only mark the import done once old data was actually read; if it could not be
      // read this time (e.g. an old window still holding it), it is tried again next start
      if (Object.keys(legacy).length) void bridge.setMeta('imported_local_storage', '1');
      setStatus({ importedLegacy: Object.keys(set).length });
    }
  } catch (err) {
    // database unreachable: keep working from localStorage so nothing is lost
    console.error('[storage] database load failed', err);
    for (const [k, v] of Object.entries(legacyLocalStorage())) raw.set(k, v);
    setStatus({ backend: 'localStorage', state: 'error', error: String((err as Error).message ?? err) });
  }

  // changes made elsewhere (app window ↔ wallpaper) appear here too
  bridge.onExternalChange?.(applyExternal);

  // last-chance flush when the window closes or is hidden
  window.addEventListener('beforeunload', flushSync);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushSync());
}

/* ------------------------------------------------------------------ write path */
const useDb = () => !!bridge && status.backend === 'sqlite';

function queue(key: string, json: string | null) {
  if (json === null) {
    delete pending.set[key];
    if (!pending.del.includes(key)) pending.del.push(key);
  } else {
    pending.set[key] = json;
    pending.del = pending.del.filter((k) => k !== key);
  }
  if (!useDb()) {
    try {
      if (json === null) localStorage.removeItem(key);
      else localStorage.setItem(key, json);
    } catch (err) {
      setStatus({ state: 'error', error: 'Penyimpanan browser penuh atau tidak tersedia.' });
      console.error(err);
    }
    pending = { set: {}, del: [] };
    setStatus({ lastSaved: Date.now() });
    return;
  }
  if (status.state !== 'saving') setStatus({ state: 'saving' });
  // throttle, not debounce: a stream of edits (typing) can never postpone saving
  if (!flushTimer) flushTimer = window.setTimeout(() => void flush(), FLUSH_MS);
}

const isEmpty = (c: Changes) => !c.del.length && !Object.keys(c.set).length;

async function flush() {
  window.clearTimeout(flushTimer);
  flushTimer = 0;
  if (!bridge || frozen || isEmpty(pending)) return;
  const batch = pending;
  pending = { set: {}, del: [] };
  try {
    const { at } = await bridge.apply(batch);
    if (isEmpty(pending)) setStatus({ state: 'saved', lastSaved: at, error: null });
  } catch (err) {
    // put the batch back underneath anything written meanwhile, and retry
    pending = {
      set: { ...batch.set, ...pending.set },
      del: [...batch.del.filter((k) => !(k in pending.set)), ...pending.del],
    };
    for (const k of Object.keys(pending.set)) pending.del = pending.del.filter((d) => d !== k);
    setStatus({ state: 'error', error: String((err as Error).message ?? err) });
    flushTimer = window.setTimeout(() => void flush(), RETRY_MS);
  }
}

export function flushSync() {
  if (!bridge || frozen || !useDb() || isEmpty(pending)) return;
  window.clearTimeout(flushTimer);
  flushTimer = 0;
  try {
    const { at } = bridge.applySync(pending);
    pending = { set: {}, del: [] };
    setStatus({ state: 'saved', lastSaved: at, error: null });
  } catch (err) {
    setStatus({ state: 'error', error: String((err as Error).message ?? err) });
  }
}

/** Wait until every queued change is in the database. */
export async function flushNow() {
  await flush();
}

/* ------------------------------------------------------------------ changes from elsewhere */
/**
 * Another view of the same database (the app window or the wallpaper) saved something.
 * Keys with a local change still waiting to be saved are skipped: ours is newer and is
 * about to be written (last write wins per key).
 */
export function applyExternal(c: ExternalChange) {
  if (frozen) return;
  if (c.type === 'reload') {
    frozen = true;
    window.location.reload();
    return;
  }
  const touched: string[] = [];
  for (const [k, v] of Object.entries(c.set ?? {})) {
    if (k in pending.set || pending.del.includes(k) || raw.get(k) === v) continue;
    raw.set(k, v);
    cache.delete(k);
    touched.push(k);
  }
  for (const k of c.del ?? []) {
    if (k in pending.set || !raw.has(k)) continue;
    raw.delete(k);
    cache.delete(k);
    touched.push(k);
  }
  for (const k of touched) listeners.get(k)?.forEach((fn) => fn());
}

/* ------------------------------------------------------------------ raw access (migrations, backup) */
export function getStored<T = unknown>(key: string): T | undefined {
  const v = raw.get(key);
  if (v === undefined) return undefined;
  try {
    return JSON.parse(v) as T;
  } catch {
    return undefined;
  }
}

export function setStored(key: string, value: unknown) {
  write(key, value);
}

export function removeStored(key: string) {
  raw.delete(key);
  cache.delete(key);
  queue(key, null);
  listeners.get(key)?.forEach((fn) => fn());
}

/** Every stored value as JSON text (includes changes not yet flushed). */
export function allStored(): Record<string, string> {
  return Object.fromEntries(raw);
}

/**
 * Replace all data (import / restore) and reload the app. Pending writes are
 * dropped on purpose — the replaced data must not be overwritten on unload.
 */
export async function replaceAllAndReload(data: Record<string, string>) {
  if (bridge && useDb()) {
    await flushNow();
    frozen = true;
    window.clearTimeout(flushTimer);
    flushTimer = 0;
    pending = { set: {}, del: [] };
    try {
      await bridge.replaceAll(data);
    } catch (err) {
      frozen = false;
      throw err;
    }
  } else {
    frozen = true;
    try {
      for (const k of Object.keys(legacyLocalStorage())) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
    } catch (err) {
      frozen = false;
      throw err;
    }
  }
  window.location.reload();
}

/* ------------------------------------------------------------------ hook */
function read<T>(key: string, fallback: () => T): T {
  if (!cache.has(key)) {
    let value: T | undefined;
    const text = raw.get(key);
    if (text !== undefined) {
      try {
        value = JSON.parse(text) as T;
      } catch {
        /* corrupt: use fallback (the stored text stays untouched until changed) */
      }
    }
    cache.set(key, value === undefined ? fallback() : value);
  }
  return cache.get(key) as T;
}

function write(key: string, value: unknown) {
  if (frozen) return;
  cache.set(key, value);
  let json: string;
  try {
    json = JSON.stringify(value);
  } catch {
    return;
  }
  if (json === undefined) return;
  if (raw.get(key) !== json) {
    raw.set(key, json); // identical values are not re-written
    queue(key, json);
  }
  listeners.get(key)?.forEach((fn) => fn());
}

type SetState<T> = (next: T | ((prev: T) => T)) => void;

export function usePersistentState<T>(key: string, initial: T | (() => T)): readonly [T, SetState<T>] {
  const initialRef = useRef(initial);
  const fallback = () => {
    const init = initialRef.current;
    return typeof init === 'function' ? (init as () => T)() : init;
  };

  const subscribe = useCallback(
    (fn: () => void) => {
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(fn);
      return () => set!.delete(fn);
    },
    [key],
  );

  const value = useSyncExternalStore(subscribe, () => read(key, fallback));

  const setValue = useCallback<SetState<T>>(
    (next) => {
      const prev = read(key, fallback);
      write(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [value, setValue] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);
