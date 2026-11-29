import { motion } from 'framer-motion';
import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { RESIZE, type ResizeLimits } from '../../layout/defaults';
import { CANVAS, clampToCanvas, collides, type Rect } from '../../layout/geometry';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { useBoardScale } from '../Board/Board';
import s from './Widget.module.css';

/** Elements inside a widget that must keep working normally (never start a drag). */
const INTERACTIVE = 'button, input, textarea, select, a, [contenteditable="true"], [data-no-drag]';
const DRAG_THRESHOLD = 6; // screen px before a press becomes a drag

type WidgetProps = {
  id: string;
  rotate?: number;
  z?: number;
  label: string;
  className?: string;
  style?: CSSProperties;
  highlighted?: boolean;
  /** Called on a plain click (no drag) on a non-interactive part of the widget. */
  onActivate?: () => void;
  resizeKind?: keyof typeof RESIZE;
  /** Hover lift; off for widgets that animate themselves. */
  lift?: boolean;
  /** Free-form object (sticker, window…): no paper shadow box. */
  bare?: boolean;
  children: ReactNode;
};

type DragState = { px: number; py: number; start: Rect; moved: boolean; current: Rect };

/**
 * A paper stuck on the board. Its rect comes from the layout store; it can be
 * dragged anywhere (cursor: grab), never drops onto another widget (it is nudged
 * to the nearest free spot instead), and optionally resized from the corner.
 */
export function Widget({ id, rotate = 0, z = 1, label, className, style, highlighted, onActivate, resizeKind, lift = true, bare, children }: WidgetProps) {
  const { rectOf, commit, obstaclesFor, freeSpot, isHidden } = useLayout();
  const scale = useBoardScale();
  const stored = rectOf(id);

  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const [live, setLive] = useState<Rect | null>(null); // rect while dragging/resizing
  const [mode, setMode] = useState<'idle' | 'drag' | 'resize'>('idle');
  const [blocked, setBlocked] = useState(false);

  const rect = live ?? stored;
  const limits: ResizeLimits | undefined = resizeKind ? RESIZE[resizeKind] : undefined;

  /** Follow the pointer on the window, so fast moves that leave the widget are not lost. */
  const track = (onMove: (x: number, y: number) => void, onEnd: () => void) => {
    const move = (ev: globalThis.PointerEvent) => onMove(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      onEnd();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  // ---------- drag ----------
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
    drag.current = { px: e.clientX, py: e.clientY, start: stored, moved: false, current: stored };
    track(dragMove, endDrag);
  };

  const dragMove = (cx_: number, cy_: number) => {
    const d = drag.current;
    if (!d) return;
    const dx = cx_ - d.px;
    const dy = cy_ - d.py;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      d.moved = true;
      setMode('drag');
    }
    const next = clampToCanvas({ ...d.start, x: d.start.x + dx / scale, y: d.start.y + dy / scale });
    d.current = next;
    setLive(next);
    setBlocked(collides(next, obstaclesFor(id)));
  };

  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    swallowNextClick();
    // read from the ref, not state: a fast drop can arrive before the re-render
    const target = d.current;
    // never stack on another widget: glide to the nearest free spot (or back home)
    const spot = freeSpot(id, target);
    if (spot && (spot.x !== d.start.x || spot.y !== d.start.y)) commit(id, spot);
    setLive(null);
    setMode('idle');
    setBlocked(false);
  };

  /** The click that follows a drag/resize release must not count as a click. */
  const swallowNextClick = () => {
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
  };

  const onClickCapture = (e: MouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const onClick = (e: MouseEvent) => {
    if (!onActivate) return;
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
    onActivate();
  };

  // ---------- resize ----------
  const onResizeDown = (e: PointerEvent<HTMLSpanElement>) => {
    if (!limits || e.button !== 0) return;
    e.stopPropagation();
    drag.current = { px: e.clientX, py: e.clientY, start: stored, moved: true, current: stored };
    setMode('resize');
    track(resizeMove, resizeEnd);
  };
  const resizeMove = (px: number, py: number) => {
    const d = drag.current;
    if (!d || !limits) return;
    // grow from the bottom-right corner, never past the canvas edge (the top-left stays put)
    const maxW = Math.min(limits.maxW, CANVAS.w - d.start.x);
    const maxH = Math.min(limits.maxH, CANVAS.h - d.start.y);
    const w = Math.min(maxW, Math.max(limits.minW, d.start.w + (px - d.px) / scale));
    const h = Math.min(maxH, Math.max(limits.minH, d.start.h + (py - d.py) / scale));
    const next = { ...d.start, w: Math.round(w), h: Math.round(h) };
    d.current = next;
    setLive(next);
    setBlocked(collides(next, obstaclesFor(id)));
  };
  const resizeEnd = () => {
    const d = drag.current;
    drag.current = null;
    swallowNextClick();
    if (d && (d.current.w !== d.start.w || d.current.h !== d.start.h)) {
      // a resize that would cover another widget is rejected (snaps back)
      if (!collides(d.current, obstaclesFor(id))) commit(id, d.current);
    }
    setLive(null);
    setMode('idle');
    setBlocked(false);
  };

  const active = mode !== 'idle';

  if (isHidden(id)) return null; // switched off in Settings → Dashboard

  return (
    <motion.section
      aria-label={label}
      data-widget={id}
      className={cx(s.widget, bare && s.bare, active && s.active, blocked && s.blocked, highlighted && s.highlighted, onActivate && s.clickable, className)}
      style={{ width: rect.w, height: rect.h, zIndex: active ? 70 : highlighted ? 40 : z, ...style }}
      initial={{ opacity: 0, y: 14, rotate, left: rect.x, top: rect.y }}
      animate={{
        opacity: 1,
        y: 0,
        left: rect.x,
        top: rect.y,
        rotate: active ? rotate * 0.3 : rotate,
        scale: mode === 'drag' ? 1.03 : highlighted ? 1.02 : 1,
      }}
      whileHover={lift && !active ? { y: -5, rotate: rotate * 0.55 } : undefined}
      transition={{
        type: 'spring',
        stiffness: 280,
        damping: 24,
        // follow the cursor 1:1 while dragging; glide when snapping/resetting
        left: active ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 26 },
        top: active ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 26 },
      }}
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
      onClick={onClick}
    >
      {children}
      {limits && (
        <span
          className={s.resize}
          data-no-drag
          onPointerDown={onResizeDown}
          title="Tarik untuk mengubah ukuran"
          aria-hidden
        />
      )}
      {blocked && <span className={s.blockedTag}>akan digeser ke tempat kosong</span>}
    </motion.section>
  );
}
