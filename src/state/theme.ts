import { useEffect } from 'react';
import { bridge, getStored, usePersistentState } from '../lib/storage';

export type ThemeKey = 'mustard' | 'pink' | 'sage' | 'vanilla' | 'orange';

/** Board colour themes. Only the board (pegboard background + title bar) changes;
 *  the paper widgets keep their own colours so the design stays the same. */
export const THEMES: Array<{ key: ThemeKey; label: string; en: string; board: string; glow: string; bar: string; symbol: string }> = [
  { key: 'mustard', label: 'Mustard klasik', en: 'Classic Mustard', board: '#E9B83F', glow: '#F2C94C', bar: '#E6B43C', symbol: '#76543A' },
  { key: 'pink', label: 'Pink lembut', en: 'Soft Pink', board: '#E8A6A3', glow: '#F3BFB8', bar: '#E9A9A6', symbol: '#7A4646' },
  { key: 'sage', label: 'Hijau sage', en: 'Sage Green', board: '#A3BA8E', glow: '#BDD0A8', bar: '#A6BC92', symbol: '#43573A' },
  { key: 'vanilla', label: 'Krem vanila', en: 'Cream Vanilla', board: '#EBD3A2', glow: '#F6E5BE', bar: '#ECD7AC', symbol: '#76543A' },
  { key: 'orange', label: 'Oranye hangat', en: 'Warm Orange', board: '#EB9650', glow: '#F5B26C', bar: '#EC9853', symbol: '#6E3E1C' },
];

const isTheme = (k: unknown): k is ThemeKey => THEMES.some((t) => t.key === k);

export const useTheme = () => usePersistentState<ThemeKey>('cozy.theme', 'mustard');

export function applyTheme(key: ThemeKey) {
  const t = THEMES.find((x) => x.key === key) ?? THEMES[0];
  document.documentElement.dataset.theme = t.key;
  void bridge?.setTitleBar(t.bar, t.symbol).catch(() => undefined);
}

/** Called once before the first render so there is no flash of the wrong colour. */
export function applyStoredTheme() {
  const k = getStored('cozy.theme');
  document.documentElement.dataset.theme = isTheme(k) ? k : 'mustard';
}

/** Keeps <html data-theme> and the window title bar in sync with the setting. */
export function ThemeSync() {
  const [theme] = useTheme();
  useEffect(() => applyTheme(isTheme(theme) ? theme : 'mustard'), [theme]);
  return null;
}
