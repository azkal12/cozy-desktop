export type Rect = { x: number; y: number; w: number; h: number };

export const CANVAS = { w: 1920, h: 1080 };

/** Small overlaps (shadows, tape, tilted corners) are fine; real stacking is not. */
const TOLERANCE = 10;

export function overlaps(a: Rect, b: Rect, tolerance = TOLERANCE) {
  return (
    a.x + tolerance < b.x + b.w &&
    b.x + tolerance < a.x + a.w &&
    a.y + tolerance < b.y + b.h &&
    b.y + tolerance < a.y + a.h
  );
}

export function clampToCanvas(r: Rect): Rect {
  return {
    ...r,
    x: Math.round(Math.min(CANVAS.w - r.w, Math.max(0, r.x))),
    y: Math.round(Math.min(CANVAS.h - r.h, Math.max(0, r.y))),
  };
}

export const collides = (r: Rect, others: Rect[]) => others.some((o) => overlaps(r, o));

/**
 * Nearest position to `r` (searching outward in rings) that sits inside the canvas
 * and does not overlap any of `others`. Returns null if nothing fits nearby.
 */
export function findFreeSpot(r: Rect, others: Rect[], maxRadius = 1400, step = 12): Rect | null {
  const start = clampToCanvas(r);
  if (!collides(start, others)) return start;
  for (let radius = step; radius <= maxRadius; radius += step) {
    let best: Rect | null = null;
    let bestDist = Infinity;
    const samples = Math.max(12, Math.round((2 * Math.PI * radius) / step));
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      const cand = clampToCanvas({ ...r, x: r.x + Math.cos(a) * radius, y: r.y + Math.sin(a) * radius });
      if (collides(cand, others)) continue;
      const d = Math.hypot(cand.x - r.x, cand.y - r.y);
      if (d < bestDist) {
        best = cand;
        bestDist = d;
      }
    }
    if (best) return best;
  }
  return null;
}
