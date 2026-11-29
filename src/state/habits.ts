import { uid, usePersistentState } from '../lib/storage';
import { dateKey } from '../lib/time';

export type HabitIcon = 'book' | 'run' | 'language' | 'sunrise' | 'prayer' | 'phone' | 'moon' | 'water' | 'heart' | 'pencil';
export type HabitColor = 'pink' | 'sky' | 'sage' | 'yellow' | 'orange' | 'cream';

export type Habit = {
  id: string;
  name: string;
  icon: HabitIcon;
  color: HabitColor;
  days: number[]; // scheduled weekdays, 0 = Sunday … 6 = Saturday
  createdAt: number;
};

/** habitId → { 'YYYY-MM-DD': true } */
export type HabitLog = Record<string, Record<string, true>>;

export const HABIT_COLORS: Record<HabitColor, { bg: string; ink: string; strong: string }> = {
  pink: { bg: '#F7CFCF', ink: '#8A4545', strong: '#E58F8F' },
  sky: { bg: '#CDE7F0', ink: '#2F5F6E', strong: '#6FA9BE' },
  sage: { bg: '#D3E0CB', ink: '#3F5E3A', strong: '#7F9C76' },
  yellow: { bg: '#FBE7A6', ink: '#7A5A12', strong: '#E5B53A' },
  orange: { bg: '#FBD3B4', ink: '#8A4C1E', strong: '#F28C45' },
  cream: { bg: '#FFF4DC', ink: '#76543A', strong: '#C49A6C' },
};

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0]; // Monday-first display order
export const DAY_SHORT: Record<number, string> = { 0: 'Min', 1: 'Sen', 2: 'Sel', 3: 'Rab', 4: 'Kam', 5: 'Jum', 6: 'Sab' };

export const SUGGESTIONS: Array<Pick<Habit, 'name' | 'icon' | 'color'>> = [
  { name: 'Membaca', icon: 'book', color: 'sky' },
  { name: 'Olahraga', icon: 'run', color: 'orange' },
  { name: 'Belajar bahasa Inggris', icon: 'language', color: 'sage' },
  { name: 'Rutinitas pagi', icon: 'sunrise', color: 'yellow' },
  { name: 'Ibadah', icon: 'prayer', color: 'cream' },
  { name: 'Kurangi screen time', icon: 'phone', color: 'pink' },
  { name: 'Tidur tepat waktu', icon: 'moon', color: 'sky' },
];

export const useHabits = () => usePersistentState<Habit[]>('cozy.habits', []);
export const useHabitLog = () => usePersistentState<HabitLog>('cozy.habit.log', {});

export const newHabit = (p: Partial<Habit> & { name: string }): Habit => ({
  id: uid(),
  icon: 'heart',
  color: 'pink',
  days: [...ALL_DAYS],
  createdAt: Date.now(),
  ...p,
});

/* ---------------------------------------------------------------- dates */

const parse = (k: string) => new Date(k + 'T00:00:00');
export const addDays = (k: string, n: number) => {
  const d = parse(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

/** Monday..Sunday of the week containing `k`. */
export function weekOf(k: string): string[] {
  const d = parse(k);
  const monday = addDays(k, -((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function monthOf(y: number, m: number): string[] {
  const n = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => dateKey(new Date(y, m, i + 1)));
}

export const isScheduled = (h: Habit, k: string) => h.days.includes(parse(k).getDay());
export const isDone = (log: HabitLog, h: Habit, k: string) => !!log[h.id]?.[k];

/** First day that counts for a habit: its creation day, or an earlier back-filled check-in. */
export function startOf(h: Habit, log: HabitLog): string {
  const created = dateKey(new Date(h.createdAt));
  const earliest = Object.keys(log[h.id] ?? {}).sort()[0];
  return earliest && earliest < created ? earliest : created;
}

/* ---------------------------------------------------------------- streaks */

/**
 * Current streak = consecutive scheduled days completed, counting back from today.
 * Unscheduled days are skipped (they neither break nor extend a streak), and today
 * not being checked *yet* does not break it — the day isn't over.
 */
export function currentStreak(h: Habit, log: HabitLog, today = dateKey(new Date())): number {
  const start = startOf(h, log);
  let k = today;
  let n = 0;
  if (isScheduled(h, k) && !isDone(log, h, k)) k = addDays(k, -1);
  for (let guard = 0; guard < 4000 && k >= start; guard++, k = addDays(k, -1)) {
    if (!isScheduled(h, k)) continue;
    if (isDone(log, h, k)) n++;
    else break;
  }
  return n;
}

/** Longest run ever (same rules as the current streak). */
export function bestStreak(h: Habit, log: HabitLog, today = dateKey(new Date())): number {
  let best = 0;
  let run = 0;
  for (let k = startOf(h, log), guard = 0; k <= today && guard < 4000; k = addDays(k, 1), guard++) {
    if (!isScheduled(h, k)) continue;
    if (isDone(log, h, k)) {
      run++;
      best = Math.max(best, run);
    } else if (k !== today) {
      run = 0;
    }
  }
  return best;
}

/* ---------------------------------------------------------------- rates */

export type Rate = { done: number; scheduled: number; pct: number };
const rate = (done: number, scheduled: number): Rate => ({ done, scheduled, pct: scheduled ? Math.round((done / scheduled) * 100) : 0 });

/** Completion over a set of days (only days the habit existed and was scheduled count). */
export function rateOver(habits: Habit[], log: HabitLog, days: string[], today = dateKey(new Date())): Rate {
  let done = 0;
  let scheduled = 0;
  for (const h of habits) {
    const start = startOf(h, log);
    for (const k of days) {
      if (k > today || k < start || !isScheduled(h, k)) continue;
      scheduled++;
      if (isDone(log, h, k)) done++;
    }
  }
  return rate(done, scheduled);
}

export const totalCheckins = (log: HabitLog, habits: Habit[]) => habits.reduce((a, h) => a + Object.keys(log[h.id] ?? {}).length, 0);

export function toggleCheckin(log: HabitLog, id: string, k: string): HabitLog {
  const cur = { ...(log[id] ?? {}) };
  if (cur[k]) delete cur[k];
  else cur[k] = true;
  return { ...log, [id]: cur };
}
