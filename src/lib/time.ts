import { useEffect, useState } from 'react';

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const WEEK_HEAD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type DayPart = 'pagi' | 'siang' | 'sore' | 'malam';
export function dayPart(hour: number): DayPart {
  if (hour >= 4 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15) return 'siang';
  if (hour >= 15 && hour < 18) return 'sore';
  return 'malam';
}

/** Current time, re-rendering at the start of every minute (or second). */
export function useNow(resolution: 'second' | 'minute' = 'minute') {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const step = resolution === 'second' ? 1000 : 60_000;
    let timer: number;
    const schedule = () => {
      const t = Date.now();
      timer = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, step - (t % step) + 5);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [resolution]);
  return now;
}
