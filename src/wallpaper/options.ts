import { useSyncExternalStore } from 'react';

/**
 * Wallpaper-only display options, set from Lively's "Customise" panel
 * (LivelyProperties.json). Lively itself remembers them per screen, so they are
 * not stored in the shared database: they do not affect the app window.
 */
export type Motion = 'penuh' | 'hemat' | 'minimal';
export type WallpaperOptions = { showCat: boolean; motion: Motion; sound: boolean; bottomInset: number };

let opts: WallpaperOptions = { showCat: true, motion: 'penuh', sound: false, bottomInset: 48 };
const listeners = new Set<() => void>();

export function setWallpaperOptions(p: Partial<WallpaperOptions>) {
  opts = { ...opts, ...p };
  document.documentElement.dataset.motion = opts.motion;
  listeners.forEach((fn) => fn());
}

export const getWallpaperOptions = () => opts;

export const useWallpaperOptions = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => opts,
  );
