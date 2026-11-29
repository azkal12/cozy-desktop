import type { DateFormat, TimeFormat } from '../state/prefs';
import { DAYS, MONTHS, pad } from './time';

/** Date for display. `year` adds the year to the long/short styles. */
export function formatDate(d: Date, fmt: DateFormat, year = false) {
  if (fmt === 'angka') return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  if (fmt === 'singkat') return `${DAYS[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}${year ? ' ' + d.getFullYear() : ''}`;
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${year ? ' ' + d.getFullYear() : ''}`;
}

/** Clock parts: 24h → { h: '09', m: '05', suffix: '' }, 12h → { h: '9', m: '05', suffix: 'AM' } */
export function clockParts(hours: number, minutes: number, fmt: TimeFormat) {
  if (fmt === '12') {
    const h = hours % 12 || 12;
    return { h: String(h), m: pad(minutes), suffix: hours < 12 ? 'AM' : 'PM' };
  }
  return { h: pad(hours), m: pad(minutes), suffix: '' };
}

export function formatTime(d: Date, fmt: TimeFormat) {
  const c = clockParts(d.getHours(), d.getMinutes(), fmt);
  return `${c.h}:${c.m}${c.suffix ? ' ' + c.suffix : ''}`;
}

/** 'HH:MM' (as stored in events) → display string. */
export function formatHM(hm: string, fmt: TimeFormat) {
  const [h, m] = hm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hm;
  const c = clockParts(h, m, fmt);
  return `${c.h}:${c.m}${c.suffix ? ' ' + c.suffix : ''}`;
}
