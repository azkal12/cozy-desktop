import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { chime, desktopNotify } from '../lib/notify';
import { isWallpaper, usePersistentState } from '../lib/storage';
import { getWallpaperOptions } from '../wallpaper/options';
import { dateKey } from '../lib/time';
import { useUI } from './ui';

export type Mode = 'focus' | 'short' | 'long';
export type Status = 'idle' | 'running' | 'paused' | 'done';
export type Durations = Record<Mode, number>; // minutes

export const MODE_LABEL: Record<Mode, string> = { focus: 'Fokus', short: 'Istirahat', long: 'Panjang' };
export const DEFAULT_DURATIONS: Durations = { focus: 25, short: 5, long: 15 };
export const LIMITS: Record<Mode, [number, number]> = { focus: [5, 90], short: [1, 30], long: [5, 60] };
export const CYCLE = 4; // focus sessions before a long break

export type Session = { id: string; mode: Mode; start: number; end: number; minutes: number; completed: boolean };
type Run = { mode: Mode; status: Status; endAt: number; remaining: number; startedAt: number };
type Prefs = { sound: boolean; notify: boolean };

type PomodoroApi = {
  mode: Mode;
  status: Status;
  remaining: number; // ms
  total: number; // ms
  durations: Durations;
  cycle: number; // completed focus sessions in the current cycle
  history: Session[];
  sessionsToday: { count: number; minutes: number };
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  start: () => void; // also resumes; after "done" it starts the next session
  pause: () => void;
  reset: () => void;
  skip: () => void;
  switchMode: (m: Mode) => void;
  setDuration: (m: Mode, minutes: number) => void;
  nextMode: Mode;
};

const Ctx = createContext<PomodoroApi | null>(null);

export function usePomodoro() {
  const api = useContext(Ctx);
  if (!api) throw new Error('usePomodoro outside PomodoroProvider');
  return api;
}

const MIN = 60_000;

/**
 * One timer for the whole app. Time is always derived from timestamps
 * (endAt − now), never by decrementing a counter, so lag, hidden windows or a
 * restart cannot make it drift. The run state is persisted: a session keeps
 * running across app restarts and is finalised at its real end time.
 */
export function PomodoroProvider({ children }: { children: ReactNode }) {
  const { notify } = useUI();
  const [durations, setDurations] = usePersistentState<Durations>('cozy.pomodoro.durations', DEFAULT_DURATIONS);
  const [history, setHistory] = usePersistentState<Session[]>('cozy.pomodoro.history', []);
  const [cycle, setCycle] = usePersistentState('cozy.pomodoro.cycle', 0);
  const [prefs, setPrefsRaw] = usePersistentState<Prefs>('cozy.pomodoro.prefs', { sound: true, notify: true });
  const [run, setRun] = usePersistentState<Run>('cozy.pomodoro.run', () => ({
    mode: 'focus',
    status: 'idle',
    endAt: 0,
    remaining: durations.focus * MIN,
    startedAt: 0,
  }));
  const [, setTick] = useState(0);

  const total = durations[run.mode] * MIN;
  const remaining = run.status === 'running' ? Math.max(0, run.endAt - Date.now()) : run.remaining;
  const nextMode: Mode = run.mode === 'focus' ? (cycle + (run.status === 'done' ? 0 : 1) >= CYCLE ? 'long' : 'short') : 'focus';

  const record = useCallback(
    (mode: Mode, start: number, end: number, completed: boolean) => {
      const minutes = Math.round((end - start) / MIN);
      if (!completed && minutes < 1) return;
      // one id per session: if the window and the wallpaper both finish the same session,
      // it is still recorded only once
      const id = `s-${mode}-${start}`;
      setHistory((h) => (h.some((x) => x.id === id) ? h : [...h.slice(-299), { id, mode, start, end, minutes, completed }]));
    },
    [setHistory],
  );

  /* ---------- finishing a session (live or caught up after a restart) ---------- */
  const finishing = useRef(false);
  const finish = useCallback(
    (r: Run) => {
      if (finishing.current) return;
      finishing.current = true;
      record(r.mode, r.startedAt || r.endAt - durations[r.mode] * MIN, r.endAt, true);
      if (r.mode === 'focus') setCycle((c) => c + 1);
      if (r.mode === 'long') setCycle(0);
      setRun({ ...r, status: 'done', remaining: 0 });
      const title = r.mode === 'focus' ? 'Sesi fokus selesai!' : 'Istirahat selesai';
      const body = r.mode === 'focus' ? 'Kerja bagus. Saatnya istirahat sebentar.' : 'Siap fokus lagi?';
      notify(`${title} ${body}`);
      // on the wallpaper: sound only when switched on in Lively; Windows notifications come from the app
      if (isWallpaper() ? getWallpaperOptions().sound : prefs.sound) chime();
      if (prefs.notify && !isWallpaper()) void desktopNotify(title, body);
      window.setTimeout(() => (finishing.current = false), 0);
    },
    [durations, notify, prefs.notify, prefs.sound, record, setCycle, setRun],
  );

  // live ticking — only re-renders; the time itself comes from endAt
  useEffect(() => {
    if (run.status !== 'running') return;
    // Re-render once per displayed second, scheduled against endAt (not a fixed
    // interval), so the display flips exactly when the shown second changes.
    let timer = 0;
    const check = () => {
      const left = run.endAt - Date.now();
      if (left <= 0) {
        finish(run);
        return;
      }
      setTick((n) => n + 1);
      timer = window.setTimeout(check, (left % 1000) + 15);
    };
    check(); // also catches a session that ended while the app was closed
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timer);
      check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [run, finish]);

  const begin = (mode: Mode, ms: number, startedAt: number) => {
    const now = Date.now();
    setRun({ mode, status: 'running', endAt: now + ms, remaining: ms, startedAt });
  };

  const today = dateKey(new Date());
  const todays = history.filter((h) => h.mode === 'focus' && dateKey(new Date(h.start)) === today);
  const sessionsToday = { count: todays.filter((h) => h.completed).length, minutes: todays.reduce((a, h) => a + h.minutes, 0) };

  const api: PomodoroApi = {
    mode: run.mode,
    status: run.status,
    remaining,
    total,
    durations,
    cycle,
    history,
    sessionsToday,
    prefs,
    nextMode,
    setPrefs: (p) => setPrefsRaw((cur) => ({ ...cur, ...p })),
    start: () => {
      if (run.status === 'running') return;
      if (run.status === 'done') {
        const m = nextMode;
        begin(m, durations[m] * MIN, Date.now());
        return;
      }
      const fresh = run.status === 'idle';
      // resume keeps the original start so the history shows the real span
      begin(run.mode, fresh ? total : run.remaining, fresh ? Date.now() : run.startedAt);
    },
    pause: () => {
      if (run.status !== 'running') return;
      setRun({ ...run, status: 'paused', remaining: Math.max(0, run.endAt - Date.now()) });
    },
    reset: () => {
      if (run.mode === 'focus' && (run.status === 'running' || run.status === 'paused')) {
        const focusedMs = total - remaining;
        record('focus', Date.now() - focusedMs, Date.now(), false);
      }
      setRun({ ...run, status: 'idle', remaining: total, endAt: 0, startedAt: 0 });
    },
    skip: () => {
      // skipping ends the current block early (partial focus time is still logged) and readies the next one
      if (run.mode === 'focus' && (run.status === 'running' || run.status === 'paused')) {
        record('focus', Date.now() - (total - remaining), Date.now(), false);
      }
      if (run.mode === 'long') setCycle(0);
      const m: Mode = run.mode === 'focus' ? (cycle + 1 >= CYCLE ? 'long' : 'short') : 'focus';
      setRun({ mode: m, status: 'idle', remaining: durations[m] * MIN, endAt: 0, startedAt: 0 });
    },
    switchMode: (m) => setRun({ mode: m, status: 'idle', remaining: durations[m] * MIN, endAt: 0, startedAt: 0 }),
    setDuration: (m, minutes) => {
      const [lo, hi] = LIMITS[m];
      const v = Math.min(hi, Math.max(lo, Math.round(minutes)));
      setDurations((d) => ({ ...d, [m]: v }));
      if (m === run.mode && run.status === 'idle') setRun({ ...run, remaining: v * MIN });
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
