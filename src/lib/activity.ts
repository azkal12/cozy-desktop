import { useSyncExternalStore } from 'react';
import { bridge, isWallpaper } from './storage';

/**
 * Is the user looking at the app? The window counts as "idle" when it is hidden
 * (minimised / in the tray) or has been in the background for a little while.
 * While idle, <html data-idle> pauses every CSS animation (see global.css) and the
 * cat curls up to sleep, so a board left open next to other work costs ~nothing.
 */
const IDLE_AFTER_BLUR_MS = 20_000;

let idle = false;
let blurTimer = 0;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === idle) return;
  idle = next;
  if (idle) document.documentElement.dataset.idle = '';
  else delete document.documentElement.dataset.idle;
  listeners.forEach((fn) => fn());
}

let outOfSight = false; // minimised / in the tray (app) or paused by Lively (wallpaper)
let update = () => {};

/** The wallpaper host (Lively) paused or resumed us — e.g. a fullscreen game is running. */
export function setOutOfSight(v: boolean) {
  outOfSight = v;
  update();
}

// A wallpaper never has keyboard focus; it is "being looked at" unless Lively pauses it.
// After 5 quiet minutes (no mouse on the desktop) it still calms down to save power.
const WALLPAPER_QUIET_MS = 5 * 60_000;

export function startActivityWatch() {
  const wallpaper = isWallpaper();
  update = () => {
    window.clearTimeout(blurTimer);
    if (outOfSight || document.visibilityState === 'hidden') return set(true);
    if (wallpaper) {
      set(false);
      blurTimer = window.setTimeout(() => set(true), WALLPAPER_QUIET_MS);
      return;
    }
    if (document.hasFocus()) return set(false);
    blurTimer = window.setTimeout(() => set(true), IDLE_AFTER_BLUR_MS);
  };
  window.addEventListener('focus', update);
  window.addEventListener('blur', update);
  document.addEventListener('visibilitychange', update);
  // moving the mouse over the board counts as looking at it, even without focus
  let lastMove = 0;
  window.addEventListener('pointermove', () => {
    if (idle && !outOfSight && document.visibilityState === 'visible') set(false);
    const now = Date.now();
    if (now - lastMove < 1000) return; // re-arm the quiet timer at most once a second
    lastMove = now;
    if (wallpaper || !document.hasFocus()) update();
  }, { passive: true });
  bridge?.desktop?.onChange((st) => {
    outOfSight = !st.visible || st.minimized;
    update();
  });
  update();
}

export const isIdle = () => idle;

export const useIdle = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => idle,
  );
