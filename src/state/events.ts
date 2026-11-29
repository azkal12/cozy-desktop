import { formatHM } from '../lib/format';
import { usePersistentState, uid } from '../lib/storage';
import type { TimeFormat } from './prefs';

/** A calendar/planner entry. Untimed events (start === null) are "all day". */
export type CalEvent = {
  id: string;
  date: string; // 'YYYY-MM-DD'
  title: string;
  start: string | null; // 'HH:MM'
  end: string | null; // 'HH:MM'
  note: string;
};

export const useEvents = () => usePersistentState<CalEvent[]>('cozy.events', []);

export const newEvent = (date: string, title: string, start: string | null = null, end: string | null = null): CalEvent => ({
  id: uid(),
  date,
  title,
  start,
  end,
  note: '',
});

/** Events of one day: all-day first, then by start time. */
export function eventsOn(events: CalEvent[], date: string): CalEvent[] {
  return events
    .filter((e) => e.date === date)
    .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? '') || a.title.localeCompare(b.title));
}

export const timeLabel = (e: CalEvent, fmt: TimeFormat = '24') =>
  e.start ? (e.end ? `${formatHM(e.start, fmt)}–${formatHM(e.end, fmt)}` : formatHM(e.start, fmt)) : 'seharian';
