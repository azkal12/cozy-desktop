/**
 * Backup format (JSON, versioned):
 *
 * {
 *   "app": "cozy-desktop",
 *   "kind": "backup",
 *   "schema": 1,                       // backup format version
 *   "appVersion": "0.6.0",
 *   "createdAt": "2026-11-29T10:00:00.000Z",
 *   "summary": { "tasks": 4, ... },    // for display only
 *   "checksum": "fnv1a-…",             // of JSON.stringify(data) — detects damaged files
 *   "data": {
 *     "profile":  { "name" },
 *     "tasks":    [...],
 *     "calendar": { "events" },
 *     "planner":  { "journal" },
 *     "notes":    [...],
 *     "pomodoro": { "history", "durations", "prefs", "cycle", "run" },
 *     "habits":   { "list", "log" },
 *     "rewards":  { "since", "weeklyPct", "reachedStage" },
 *     "cat":      { "profile", "stats" },
 *     "layout":   { "positions", "extraDefaults", "saved", "hidden" },
 *     "settings": { "theme", "ambience", "prefs", "quote", "candle", "polaroidCaptions" },
 *     "extra":    { "<any other cozy.* key>": value }
 *   }
 * }
 *
 * Every field is validated before anything is replaced; a file that fails is
 * rejected as a whole, so an import can never leave the app half-broken.
 */

export const BACKUP_SCHEMA = 1;
export const APP_VERSION = '1.1.0';

/* ------------------------------------------------------------------ tiny validators */
type V = (v: unknown, path: string, errs: string[]) => void;

const fail = (errs: string[], path: string, msg: string) => {
  if (errs.length < 40) errs.push(`${path}: ${msg}`);
};
const str =
  (opt: { min?: number; max?: number } = {}): V =>
  (v, p, e) => {
    if (typeof v !== 'string') return fail(e, p, 'harus berupa teks');
    if (opt.min !== undefined && v.trim().length < opt.min) fail(e, p, 'tidak boleh kosong');
    if (opt.max !== undefined && v.length > opt.max) fail(e, p, `terlalu panjang (maks ${opt.max})`);
  };
const num =
  (lo = -Infinity, hi = Infinity, int = false): V =>
  (v, p, e) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fail(e, p, 'harus berupa angka');
    if (v < lo || v > hi) fail(e, p, `di luar rentang ${lo}–${hi}`);
    if (int && !Number.isInteger(v)) fail(e, p, 'harus bilangan bulat');
  };
const bool: V = (v, p, e) => {
  if (typeof v !== 'boolean') fail(e, p, 'harus true/false');
};
const oneOf =
  (xs: readonly string[]): V =>
  (v, p, e) => {
    if (typeof v !== 'string' || !xs.includes(v)) fail(e, p, `nilai tidak dikenal (${JSON.stringify(v)})`);
  };
const re =
  (rx: RegExp, label: string): V =>
  (v, p, e) => {
    if (typeof v !== 'string' || !rx.test(v)) fail(e, p, `format ${label} tidak valid`);
  };
const nullable =
  (inner: V): V =>
  (v, p, e) => {
    if (v !== null) inner(v, p, e);
  };
const literalTrue: V = (v, p, e) => {
  if (v !== true) fail(e, p, 'harus true');
};
type Shape = Record<string, V | { opt: V }>;
const opt = (inner: V) => ({ opt: inner });
const obj =
  (shape: Shape): V =>
  (v, p, e) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(e, p, 'harus berupa objek');
    const o = v as Record<string, unknown>;
    for (const [k, rule] of Object.entries(shape)) {
      const isOpt = typeof rule === 'object';
      const fn = isOpt ? rule.opt : rule;
      if (!(k in o) || o[k] === undefined) {
        if (!isOpt) fail(e, `${p}.${k}`, 'wajib ada');
        continue;
      }
      fn(o[k], `${p}.${k}`, e);
    }
  };
const arr =
  (item: V, opt: { max?: number } = {}): V =>
  (v, p, e) => {
    if (!Array.isArray(v)) return fail(e, p, 'harus berupa daftar');
    if (opt.max !== undefined && v.length > opt.max) fail(e, p, `terlalu banyak item (maks ${opt.max})`);
    v.forEach((x, i) => item(x, `${p}[${i}]`, e));
  };
const rec =
  (item: V, keyRule?: V): V =>
  (v, p, e) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(e, p, 'harus berupa objek');
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      keyRule?.(k, `${p} (kunci "${k}")`, e);
      item(x, `${p}.${k}`, e);
    }
  };

const ID = str({ min: 1, max: 80 });
const DATE = re(/^\d{4}-\d{2}-\d{2}$/, 'tanggal (YYYY-MM-DD)');
const HM = re(/^\d{2}:\d{2}$/, 'jam (HH:MM)');
const TIME = num(0);
const RECT = obj({ x: num(-2000, 4000), y: num(-2000, 4000), w: num(10, 4000), h: num(10, 4000) });

export const THEME_KEYS = ['mustard', 'pink', 'sage', 'vanilla', 'orange'] as const;
export const SCENE_KEYS = ['pagi', 'mendung', 'senja', 'hujan', 'malam'] as const;
const COATS = ['oranye', 'krem', 'abu', 'hitam'] as const;
const NOTE_COLORS = ['yellow', 'pink', 'sky', 'sage', 'cream', 'orange'] as const;
const MODES = ['focus', 'short', 'long'] as const;

/* ------------------------------------------------------------------ key map */
type Field = { key: string; path: [string, string?]; rule: V; label?: string };

const F = (key: string, section: string, field: string | undefined, rule: V): Field => ({ key, path: [section, field], rule });

export const FIELDS: Field[] = [
  F('cozy.name', 'profile', 'name', str({ max: 40 })),
  F(
    'cozy.tasks',
    'tasks',
    undefined,
    arr(
      obj({
        id: ID,
        title: str({ max: 400 }),
        done: bool,
        priority: oneOf(['low', 'medium', 'high']),
        category: oneOf(['work', 'personal', 'learning', 'creative', 'important']),
        deadline: nullable(DATE),
        createdAt: TIME,
        completedAt: nullable(TIME),
      }),
      { max: 5000 },
    ),
  ),
  F(
    'cozy.events',
    'calendar',
    'events',
    arr(obj({ id: ID, date: DATE, title: str({ max: 400 }), start: nullable(HM), end: nullable(HM), note: opt(str({ max: 5000 })) }), { max: 10000 }),
  ),
  F('cozy.journal', 'planner', 'journal', rec(str({ max: 50000 }), DATE)),
  F(
    'cozy.notes',
    'notes',
    undefined,
    arr(
      obj({ id: ID, kind: str({ max: 40 }), color: oneOf(NOTE_COLORS), rotate: num(-45, 45), text: str({ max: 2000 }), pinned: opt(bool), updatedAt: opt(TIME) }),
      { max: 500 },
    ),
  ),
  F(
    'cozy.pomodoro.history',
    'pomodoro',
    'history',
    arr(obj({ id: ID, mode: oneOf(MODES), start: TIME, end: TIME, minutes: num(0, 1000), completed: bool }), { max: 50000 }),
  ),
  F('cozy.pomodoro.durations', 'pomodoro', 'durations', obj({ focus: num(1, 180), short: num(1, 60), long: num(1, 120) })),
  F('cozy.pomodoro.prefs', 'pomodoro', 'prefs', obj({ sound: bool, notify: bool })),
  F('cozy.pomodoro.cycle', 'pomodoro', 'cycle', num(0, 100, true)),
  F(
    'cozy.pomodoro.run',
    'pomodoro',
    'run',
    obj({ mode: oneOf(MODES), status: oneOf(['idle', 'running', 'paused', 'done']), endAt: num(), remaining: num(), startedAt: num() }),
  ),
  F(
    'cozy.habits',
    'habits',
    'list',
    arr(
      obj({ id: ID, name: str({ min: 1, max: 60 }), icon: str({ min: 1, max: 30 }), color: str({ min: 1, max: 30 }), days: arr(num(0, 6, true), { max: 7 }), createdAt: TIME }),
      { max: 200 },
    ),
  ),
  F('cozy.habit.log', 'habits', 'log', rec(rec(literalTrue, DATE))),
  F('cozy.rewards.since', 'rewards', 'since', TIME),
  F('cozy.rewards.weeklyPct', 'rewards', 'weeklyPct', num(10, 100)),
  F('cozy.rewards.reachedStage', 'rewards', 'reachedStage', num(0, 3, true)),
  F('cozy.cat.profile', 'cat', 'profile', obj({ name: str({ min: 1, max: 24 }), coat: oneOf(COATS), spot: oneOf(['keranjang', 'catatan', 'timer', 'jendela']), wander: bool })),
  F('cozy.cat.stats', 'cat', 'stats', obj({ fullness: num(0, 100), happiness: num(0, 100), energy: num(0, 100), at: TIME })),
  F('cozy.layout', 'layout', 'positions', rec(RECT)),
  F('cozy.layout.extraDefaults', 'layout', 'extraDefaults', rec(RECT)),
  F('cozy.layout.saved', 'layout', 'saved', nullable(obj({ at: TIME, layout: rec(RECT) }))),
  F('cozy.layout.hidden', 'layout', 'hidden', arr(str({ min: 1, max: 60 }), { max: 100 })),
  F('cozy.theme', 'settings', 'theme', oneOf(THEME_KEYS)),
  F('cozy.scene', 'settings', 'ambience', oneOf(SCENE_KEYS)),
  F(
    'cozy.prefs',
    'settings',
    'prefs',
    obj({
      dateFormat: oneOf(['panjang', 'singkat', 'angka']),
      timeFormat: oneOf(['24', '12']),
      ambienceSound: bool,
      ambienceVolume: num(0, 1),
    }),
  ),
  F('cozy.quote', 'settings', 'quote', num(0, 10000, true)),
  F('cozy.candle', 'settings', 'candle', bool),
  F('cozy.polaroid.captions', 'settings', 'polaroidCaptions', arr(str({ max: 60 }), { max: 20 })),
];

const BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));
const SECTIONS = ['profile', 'tasks', 'calendar', 'planner', 'notes', 'pomodoro', 'habits', 'rewards', 'cat', 'layout', 'settings', 'extra'];

/* ------------------------------------------------------------------ checksum */
export function fnv1a(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return 'fnv1a-' + (h >>> 0).toString(16).padStart(8, '0');
}

/* ------------------------------------------------------------------ summary */
export type Summary = {
  tasks: number;
  events: number;
  notes: number;
  journal: number;
  habits: number;
  checkins: number;
  focus: number;
  catName: string;
};

const parse = (raw: Record<string, string>, key: string): unknown => {
  try {
    return raw[key] === undefined ? undefined : JSON.parse(raw[key]);
  } catch {
    return undefined;
  }
};

export function summarize(kv: Record<string, string>): Summary {
  const len = (k: string) => {
    const v = parse(kv, k);
    return Array.isArray(v) ? v.length : 0;
  };
  const journal = parse(kv, 'cozy.journal') as Record<string, string> | undefined;
  const log = parse(kv, 'cozy.habit.log') as Record<string, Record<string, true>> | undefined;
  const history = parse(kv, 'cozy.pomodoro.history') as Array<{ mode: string; completed: boolean }> | undefined;
  const cat = parse(kv, 'cozy.cat.profile') as { name?: string } | undefined;
  return {
    tasks: len('cozy.tasks'),
    events: len('cozy.events'),
    notes: len('cozy.notes'),
    journal: journal ? Object.values(journal).filter((t) => typeof t === 'string' && t.trim()).length : 0,
    habits: len('cozy.habits'),
    checkins: log ? Object.values(log).reduce((a, d) => a + Object.keys(d ?? {}).length, 0) : 0,
    focus: Array.isArray(history) ? history.filter((s) => s.mode === 'focus' && s.completed).length : 0,
    catName: cat?.name ?? 'Mochi',
  };
}

/* ------------------------------------------------------------------ build */
export function buildBackup(kv: Record<string, string>, now = new Date()) {
  const data: Record<string, Record<string, unknown> | unknown> = {};
  const extra: Record<string, unknown> = {};
  for (const [key, text] of Object.entries(kv)) {
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      continue; // a damaged value is never exported
    }
    const f = BY_KEY.get(key);
    if (!f) {
      extra[key] = value;
      continue;
    }
    const [section, field] = f.path;
    if (field === undefined) data[section] = value;
    else data[section] = { ...((data[section] as Record<string, unknown>) ?? {}), [field]: value };
  }
  if (Object.keys(extra).length) data.extra = extra;
  const ordered: Record<string, unknown> = {};
  for (const s of SECTIONS) if (s in data) ordered[s] = data[s];
  return {
    app: 'cozy-desktop',
    kind: 'backup',
    schema: BACKUP_SCHEMA,
    appVersion: APP_VERSION,
    createdAt: now.toISOString(),
    summary: summarize(kv),
    checksum: fnv1a(JSON.stringify(ordered)),
    data: ordered,
  };
}

export const backupText = (kv: Record<string, string>) => JSON.stringify(buildBackup(kv), null, 2);

/* ------------------------------------------------------------------ parse + validate */
export type ParsedBackup =
  | { ok: true; kv: Record<string, string>; summary: Summary; createdAt: string | null; appVersion: string | null; warnings: string[] }
  | { ok: false; errors: string[] };

export function parseBackup(text: string): ParsedBackup {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['File ini bukan JSON yang valid (mungkin rusak atau terpotong).'] };
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { ok: false, errors: ['Isi file bukan backup Cozy Desktop.'] };
  const d = doc as Record<string, unknown>;
  if (d.app !== 'cozy-desktop' || d.kind !== 'backup') return { ok: false, errors: ['File ini bukan backup Cozy Desktop.'] };
  if (typeof d.schema !== 'number' || !Number.isInteger(d.schema) || d.schema < 1) return { ok: false, errors: ['Versi skema backup tidak ada atau tidak valid.'] };
  if (d.schema > BACKUP_SCHEMA)
    return { ok: false, errors: [`Backup ini dibuat oleh versi aplikasi yang lebih baru (skema ${d.schema}). Perbarui Cozy Desktop dulu.`] };
  if (!d.data || typeof d.data !== 'object' || Array.isArray(d.data)) return { ok: false, errors: ['Bagian "data" tidak ada di backup.'] };

  const data = d.data as Record<string, unknown>;
  if (typeof d.checksum === 'string' && d.checksum !== fnv1a(JSON.stringify(data))) {
    return { ok: false, errors: ['Checksum tidak cocok: isi backup berubah atau rusak sejak dibuat.'] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const kv: Record<string, string> = {};

  for (const section of Object.keys(data)) {
    if (!SECTIONS.includes(section)) warnings.push(`Bagian "${section}" tidak dikenal dan dilewati.`);
  }

  for (const f of FIELDS) {
    const [section, field] = f.path;
    const sec = data[section];
    if (sec === undefined) continue;
    let value: unknown;
    if (field === undefined) value = sec;
    else {
      if (!sec || typeof sec !== 'object' || Array.isArray(sec)) {
        if (!errors.some((e) => e.startsWith(section + ':'))) errors.push(`${section}: harus berupa objek`);
        continue;
      }
      value = (sec as Record<string, unknown>)[field];
      if (value === undefined) continue;
    }
    f.rule(value, field ? `${section}.${field}` : section, errors);
    // accidental duplicates (same id twice) are dropped, keeping the first
    if (Array.isArray(value) && value.every((x) => x && typeof x === 'object' && 'id' in x)) {
      const seen = new Set<string>();
      const unique = value.filter((x) => {
        const id = String((x as { id: unknown }).id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      if (unique.length !== value.length) warnings.push(`${field ? `${section}.${field}` : section}: ${value.length - unique.length} data ganda dilewati.`);
      value = unique;
    }
    kv[f.key] = JSON.stringify(value);
  }

  // habit log entries must belong to an existing habit
  if (kv['cozy.habits'] && kv['cozy.habit.log'] && !errors.length) {
    const ids = new Set((JSON.parse(kv['cozy.habits']) as Array<{ id: string }>).map((h) => h.id));
    const log = JSON.parse(kv['cozy.habit.log']) as Record<string, unknown>;
    const orphans = Object.keys(log).filter((id) => !ids.has(id));
    if (orphans.length) {
      for (const id of orphans) delete log[id];
      kv['cozy.habit.log'] = JSON.stringify(log);
      warnings.push(`${orphans.length} riwayat kebiasaan tanpa kebiasaan dilewati.`);
    }
  }

  if (data.extra !== undefined) {
    if (!data.extra || typeof data.extra !== 'object' || Array.isArray(data.extra)) errors.push('extra: harus berupa objek');
    else
      for (const [k, v] of Object.entries(data.extra as Record<string, unknown>)) {
        if (!/^cozy\.[\w.:-]{1,120}$/.test(k) || BY_KEY.has(k)) {
          warnings.push(`extra: kunci "${k}" dilewati.`);
          continue;
        }
        kv[k] = JSON.stringify(v);
      }
  }

  if (errors.length) return { ok: false, errors };
  if (!Object.keys(kv).length) return { ok: false, errors: ['Backup tidak berisi data apa pun.'] };

  return {
    ok: true,
    kv,
    summary: summarize(kv),
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : null,
    appVersion: typeof d.appVersion === 'string' ? d.appVersion : null,
    warnings,
  };
}
