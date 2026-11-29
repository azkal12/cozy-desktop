import type { Rect } from './geometry';

/** Default composition (1920×1080 canvas units) — matches the reference layout. */
export const DEFAULT_LAYOUT: Record<string, Rect> = {
  greeting: { x: 150, y: 30, w: 440, h: 96 },
  date: { x: 612, y: 46, w: 290, h: 62 },
  clock: { x: 914, y: 46, w: 112, h: 62 },
  todo: { x: 150, y: 338, w: 404, h: 472 },
  habits: { x: 150, y: 826, w: 404, h: 188 },
  polaroids: { x: 584, y: 350, w: 430, h: 186 },
  calendar: { x: 1046, y: 44, w: 452, h: 612 },
  pomodoro: { x: 1548, y: 52, w: 330, h: 420 },
  quote: { x: 1050, y: 694, w: 216, h: 300 },
  window: { x: 1556, y: 490, w: 364, h: 590 },
  cat: { x: 606, y: 836, w: 176, h: 182 },
  journal: { x: 796, y: 830, w: 216, h: 210 },
  notepad: { x: 1302, y: 934, w: 150, h: 120 },
  // starter sticky notes (user-created notes register their own default)
  'note:n1': { x: 600, y: 556, w: 206, h: 196 },
  'note:n2': { x: 820, y: 598, w: 206, h: 196 },
  'note:n3': { x: 1290, y: 716, w: 206, h: 196 },
};

/** Fixed areas widgets may not be dropped on. */
export const FIXED_OBSTACLES: Rect[] = [
  { x: 20, y: 140, w: 110, h: 845 }, // sidebar
  { x: 146, y: 130, w: 730, h: 200 }, // top shelf decoration
];

export type ResizeLimits = { minW: number; maxW: number; minH: number; maxH: number };

export const RESIZE: Partial<Record<string, ResizeLimits>> = {
  todo: { minW: 340, maxW: 540, minH: 400, maxH: 760 },
  note: { minW: 160, maxW: 320, minH: 150, maxH: 300 },
};
