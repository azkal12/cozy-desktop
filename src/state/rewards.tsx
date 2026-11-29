import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getStored, usePersistentState } from '../lib/storage';
import { dateKey } from '../lib/time';
import { addDays, isScheduled, startOf, useHabitLog, useHabits, weekOf } from './habits';
import { usePomodoro } from './pomodoro';
import { useTasks } from './tasks';

/**
 * Light gamification. Points are "tetes air" (water drops) that grow a plant.
 * They are *derived* from what really happened — completed tasks, finished focus
 * sessions, habit check-ins and weekly targets — never stored as a free-floating
 * counter, so un-ticking something simply removes its drops (no farming, no drift).
 */

export const POINTS = { task: 5, focus: 10, habit: 5, weekly: 30 } as const;
export type RewardKind = keyof typeof POINTS;

export const STAGES = [
  { key: 'seedling', label: 'Kecambah', at: 0 },
  { key: 'small', label: 'Tanaman kecil', at: 60 },
  { key: 'growing', label: 'Tanaman tumbuh', at: 220 },
  { key: 'mature', label: 'Tanaman dewasa', at: 500 },
] as const;

const THIRSTY_AFTER_DAYS = 3;
const MIN_WEEK = 3; // minimum scheduled/required check-ins for a weekly target

type Entry = { key: string; kind: RewardKind; amount: number; at: number };
export type RewardEvent = { kind: RewardKind | 'focusMilestone'; key: string; id: number; count?: number };

type RewardsApi = {
  total: number;
  byKind: Record<RewardKind, number>;
  stage: number; // 0..3, never goes down
  nextAt: number | null;
  thirsty: boolean;
  week: { goal: number; done: number; scheduled: number; reached: boolean; pct: number };
  weeklyPct: number;
  setWeeklyPct: (p: number) => void;
  recent: Entry[];
  lastEvent: RewardEvent | null;
};

const Ctx = createContext<RewardsApi | null>(null);

export function useRewards() {
  const api = useContext(Ctx);
  if (!api) throw new Error('useRewards outside RewardsProvider');
  return api;
}

const dayStartMs = (k: string) => new Date(k + 'T12:00:00').getTime();

export function RewardsProvider({ children }: { children: ReactNode }) {
  const [tasks] = useTasks();
  const [habits] = useHabits();
  const [log] = useHabitLog();
  const pomo = usePomodoro();
  // tasks & focus sessions only count from the moment rewards exist (no surprise back-pay)
  const [since, setSince] = usePersistentState('cozy.rewards.since', () => Date.now());
  const [weeklyPct, setWeeklyPct] = usePersistentState('cozy.rewards.weeklyPct', 70);
  const [reached, setReached] = usePersistentState('cozy.rewards.reachedStage', 0);
  const [lastEvent, setLastEvent] = useState<RewardEvent | null>(null);
  const today = dateKey(new Date());

  // the start moment must really be stored, or every restart would reset it (and drop drops)
  useEffect(() => {
    if (getStored('cozy.rewards.since') === undefined) setSince(since);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- weekly target for any week ---------- */
  const weekStats = (anyDay: string) => {
    let scheduled = 0;
    let done = 0;
    for (const k of weekOf(anyDay)) {
      for (const h of habits) {
        if (k < startOf(h, log) || !isScheduled(h, k)) continue;
        scheduled++;
        if (log[h.id]?.[k]) done++;
      }
    }
    // a week needs at least 3 scheduled check-ins to have a target (no trivial "wins"),
    // and the target itself is never below 3
    const goal = scheduled >= MIN_WEEK ? Math.max(MIN_WEEK, Math.ceil((scheduled * weeklyPct) / 100)) : 0;
    return { scheduled, done, goal, reached: goal > 0 && done >= goal };
  };

  /* ---------- the ledger, derived ---------- */
  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    for (const t of tasks) {
      if (t.done && t.completedAt && t.completedAt >= since) out.push({ key: `task:${t.id}`, kind: 'task', amount: POINTS.task, at: t.completedAt });
    }
    for (const s of pomo.history) {
      if (s.mode === 'focus' && s.completed && s.end >= since) out.push({ key: `focus:${s.id}`, kind: 'focus', amount: POINTS.focus, at: s.end });
    }
    const weeks = new Set<string>();
    for (const h of habits) {
      for (const k of Object.keys(log[h.id] ?? {})) {
        out.push({ key: `habit:${h.id}:${k}`, kind: 'habit', amount: POINTS.habit, at: dayStartMs(k) });
        weeks.add(weekOf(k)[0]);
      }
    }
    for (const monday of weeks) {
      const w = weekStats(monday);
      if (w.reached) out.push({ key: `week:${monday}`, kind: 'weekly', amount: POINTS.weekly, at: dayStartMs(addDays(monday, 6)) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, pomo.history, habits, log, since, weeklyPct]);

  const total = entries.reduce((a, e) => a + e.amount, 0);
  const byKind = entries.reduce((a, e) => ({ ...a, [e.kind]: a[e.kind] + e.amount }), { task: 0, focus: 0, habit: 0, weekly: 0 } as Record<RewardKind, number>);
  const earned = STAGES.reduce((st, s, i) => (total >= s.at ? i : st), 0);
  const stage = Math.max(earned, reached);
  const nextAt = stage < STAGES.length - 1 ? STAGES[stage + 1].at : null;
  const last = entries.reduce((a, e) => Math.max(a, e.at), 0);
  const thirsty = total > 0 && Date.now() - last > THIRSTY_AFTER_DAYS * 86_400_000;
  const week = (() => {
    const w = weekStats(today);
    return { ...w, pct: w.goal ? Math.min(100, Math.round((w.done / w.goal) * 100)) : 0 };
  })();

  // the plant never shrinks: remember the highest stage ever reached
  useEffect(() => {
    if (earned > reached) setReached(earned);
  }, [earned, reached, setReached]);

  /* ---------- announce *new* rewards (not the ones present at start-up) ---------- */
  const prevKeys = useRef<Set<string> | null>(null);
  useEffect(() => {
    const keys = new Set(entries.map((e) => e.key));
    const prev = prevKeys.current;
    prevKeys.current = keys;
    if (!prev) return;
    const fresh = entries.filter((e) => !prev.has(e.key));
    if (!fresh.length) return;
    const order: RewardKind[] = ['weekly', 'focus', 'habit', 'task'];
    const top = fresh.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
    setLastEvent({ kind: top.kind, key: top.key, id: Date.now() });
  }, [entries]);

  // a little extra moment after the 3rd and 6th focus session of a day
  const focusToday = pomo.sessionsToday.count;
  const prevFocus = useRef(focusToday);
  useEffect(() => {
    const before = prevFocus.current;
    prevFocus.current = focusToday;
    if (focusToday > before && (focusToday === 3 || focusToday === 6)) {
      setLastEvent({ kind: 'focusMilestone', key: `fm:${today}:${focusToday}`, id: Date.now(), count: focusToday });
    }
  }, [focusToday, today]);

  const recent = [...entries].sort((a, b) => b.at - a.at).slice(0, 8);

  return (
    <Ctx.Provider value={{ total, byKind, stage, nextAt, thirsty, week, weeklyPct, setWeeklyPct, recent, lastEvent }}>{children}</Ctx.Provider>
  );
}
