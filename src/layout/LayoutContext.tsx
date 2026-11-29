import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { usePersistentState } from '../lib/storage';
import { DEFAULT_LAYOUT, FIXED_OBSTACLES } from './defaults';
import { collides, findFreeSpot, type Rect } from './geometry';

type Layout = Record<string, Rect>;
type Saved = { at: number; layout: Layout } | null;

type LayoutApi = {
  rects: Layout;
  rectOf: (id: string) => Rect;
  /** Commit a new rect for a widget (pushes the old layout to undo history). */
  commit: (id: string, rect: Rect) => void;
  /** Register a widget default that is not in DEFAULT_LAYOUT (e.g. a new sticky note). */
  addDefault: (id: string, rect: Rect) => void;
  removeWidget: (id: string) => void;
  obstaclesFor: (id: string) => Rect[];
  freeSpot: (id: string, rect: Rect) => Rect | null;
  save: () => void;
  restoreSaved: () => void;
  undo: () => void;
  reset: () => void;
  saved: Saved;
  canUndo: boolean;
  /** Widget visibility (Phase 6). Sticky notes are hidden together via the id 'notes'. */
  isHidden: (id: string) => boolean;
  setHidden: (id: string, hidden: boolean) => void;
  hidden: string[];
  /** Put one widget back at its default place and size (or the nearest free spot). */
  resetWidget: (id: string) => void;
  /** Change a widget's size in place, never overlapping: 'ok', 'partial' (grew as far as
   *  the free space allows) or false (no room at all). */
  resizeTo: (id: string, w: number, h: number) => 'ok' | 'partial' | false;
};

const Ctx = createContext<LayoutApi | null>(null);

function omit(layout: Layout, id: string): Layout {
  const copy = { ...layout };
  delete copy[id];
  return copy;
}

export function useLayout() {
  const api = useContext(Ctx);
  if (!api) throw new Error('useLayout outside LayoutProvider');
  return api;
}

export function LayoutProvider({ children }: { children: ReactNode }) {
  // user positions (overrides on top of defaults)
  const [overrides, setOverrides] = usePersistentState<Layout>('cozy.layout', {});
  // defaults for dynamic widgets (sticky notes)
  const [extraDefaults, setExtraDefaults] = usePersistentState<Layout>('cozy.layout.extraDefaults', {});
  const [saved, setSaved] = usePersistentState<Saved>('cozy.layout.saved', null);
  const [hiddenRaw, setHiddenList] = usePersistentState<string[]>('cozy.layout.hidden', []);
  const hidden = useMemo(() => (Array.isArray(hiddenRaw) ? hiddenRaw : []), [hiddenRaw]);
  // undo history is per session on purpose (positions themselves are always saved)
  const [history, setHistory] = useState<Layout[]>([]);

  const defaults = useMemo(() => ({ ...DEFAULT_LAYOUT, ...extraDefaults }), [extraDefaults]);
  const rects = useMemo(() => {
    const out: Layout = {};
    for (const id of Object.keys(defaults)) out[id] = overrides[id] ?? defaults[id];
    return out;
  }, [defaults, overrides]);

  const pushHistory = useCallback(() => setHistory((h) => [...h.slice(-29), overrides]), [overrides]);

  const rectOf = useCallback((id: string) => rects[id] ?? { x: 0, y: 0, w: 100, h: 100 }, [rects]);

  const commit = useCallback(
    (id: string, rect: Rect) => {
      pushHistory();
      setOverrides((o) => ({ ...o, [id]: rect }));
    },
    [pushHistory, setOverrides],
  );

  const addDefault = useCallback((id: string, rect: Rect) => setExtraDefaults((d) => ({ ...d, [id]: rect })), [setExtraDefaults]);

  const removeWidget = useCallback(
    (id: string) => {
      setExtraDefaults((d) => omit(d, id));
      setOverrides((o) => omit(o, id));
    },
    [setExtraDefaults, setOverrides],
  );

  const isHidden = useCallback((id: string) => hidden.includes(id) || (id.startsWith('note:') && hidden.includes('notes')), [hidden]);

  // hidden widgets are not obstacles: the space they leave is free to use
  const obstaclesFor = useCallback(
    (id: string) => [...FIXED_OBSTACLES, ...Object.entries(rects).filter(([k]) => k !== id && !isHidden(k)).map(([, r]) => r)],
    [rects, isHidden],
  );

  const freeSpot = useCallback((id: string, rect: Rect) => findFreeSpot(rect, obstaclesFor(id)), [obstaclesFor]);

  const api: LayoutApi = {
    rects,
    rectOf,
    commit,
    addDefault,
    removeWidget,
    obstaclesFor,
    freeSpot,
    save: () => setSaved({ at: Date.now(), layout: overrides }),
    restoreSaved: () => {
      if (!saved) return;
      pushHistory();
      setOverrides(saved.layout);
    },
    undo: () => {
      if (!history.length) return;
      setOverrides(history[history.length - 1]);
      setHistory(history.slice(0, -1));
    },
    reset: () => {
      pushHistory();
      setOverrides({});
    },
    saved,
    canUndo: history.length > 0,
    hidden,
    isHidden,
    setHidden: (id, hide) => {
      setHiddenList((list) => {
        const cur = Array.isArray(list) ? list : [];
        return hide ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id);
      });
      if (hide) return;
      // coming back: if something now sits in its place, move it to the nearest free spot
      const ids = id === 'notes' ? Object.keys(rects).filter((k) => k.startsWith('note:')) : [id];
      const taken: Rect[] = [];
      const moves: Layout = {};
      for (const wid of ids) {
        const r = rects[wid];
        if (!r) continue;
        const obstacles = [...obstaclesFor(wid), ...taken];
        if (collides(r, obstacles)) {
          const spot = findFreeSpot(r, obstacles);
          if (spot) {
            moves[wid] = spot;
            taken.push(spot);
            continue;
          }
        }
        taken.push(r);
      }
      if (Object.keys(moves).length) setOverrides((o) => ({ ...o, ...moves }));
    },
    resetWidget: (id) => {
      const def = defaults[id];
      if (!def) return;
      pushHistory();
      const spot = collides(def, obstaclesFor(id)) ? findFreeSpot(def, obstaclesFor(id)) : def;
      setOverrides((o) => (spot && spot !== def ? { ...o, [id]: spot } : omit(o, id)));
    },
    resizeTo: (id, w, h) => {
      const r = rectOf(id);
      const obstacles = obstaclesFor(id);
      const place = (nw: number, nh: number): Rect => ({ x: Math.max(0, Math.min(r.x, 1920 - nw)), y: Math.max(0, Math.min(r.y, 1080 - nh)), w: nw, h: nh });
      const fits = (nw: number, nh: number) => !collides(place(nw, nh), obstacles);
      /** largest value from `to` back towards `from` that still fits */
      const largest = (from: number, to: number, test: (v: number) => boolean) => {
        for (let i = 0; i <= 24; i++) {
          const v = Math.round(to + ((from - to) * i) / 24);
          if (test(v)) return v;
        }
        return null;
      };
      // the widget stays where it is; each side grows as far as the free space allows
      const nw = largest(Math.min(r.w, w), w, (v) => fits(v, Math.min(r.h, h)));
      if (nw === null) return false;
      const nh = largest(Math.min(r.h, h), h, (v) => fits(nw, v));
      if (nh === null) return false;
      commit(id, place(nw, nh));
      return nw === w && nh === h ? 'ok' : 'partial';
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
