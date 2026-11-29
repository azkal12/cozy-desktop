import { usePersistentState } from '../lib/storage';

export type DateFormat = 'panjang' | 'singkat' | 'angka';
export type TimeFormat = '24' | '12';

export type Prefs = {
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
  /** ambience audio is always OFF until the user turns it on */
  ambienceSound: boolean;
  ambienceVolume: number; // 0..1
};

export const DEFAULT_PREFS: Prefs = { dateFormat: 'panjang', timeFormat: '24', ambienceSound: false, ambienceVolume: 0.35 };

/** General preferences (timer sound/notification live with the timer: cozy.pomodoro.prefs). */
export function usePrefs() {
  const [stored, set] = usePersistentState<Prefs>('cozy.prefs', DEFAULT_PREFS);
  const prefs = { ...DEFAULT_PREFS, ...stored };
  const update = (p: Partial<Prefs>) => set((cur) => ({ ...DEFAULT_PREFS, ...cur, ...p }));
  return [prefs, update] as const;
}
