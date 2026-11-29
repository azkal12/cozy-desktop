import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Coat, Pose } from '../components/Cat/CatSprite';
import { useTasks } from './tasks';
import { useLayout } from '../layout/LayoutContext';
import { usePersistentState } from '../lib/storage';
import { usePomodoro } from './pomodoro';
import { useRewards } from './rewards';
import { useScene } from './scene';
import { isIdle, useIdle } from '../lib/activity';
import { isWallpaper } from '../lib/storage';
import { getWallpaperOptions } from '../wallpaper/options';

/* ================================================================ types */

export type Spot = 'keranjang' | 'catatan' | 'timer' | 'jendela';
export const SPOTS: Array<{ key: Spot; label: string }> = [
  { key: 'keranjang', label: 'keranjang' },
  { key: 'catatan', label: 'dekat sticky notes' },
  { key: 'timer', label: 'dekat timer' },
  { key: 'jendela', label: 'ambang jendela' },
];

export type Stats = { fullness: number; happiness: number; energy: number; at: number };
type Profile = { name: string; coat: Coat; spot: Spot; wander: boolean };
type Effect = 'hearts' | 'zzz' | 'food' | 'yarn' | 'sparkle' | 'confetti' | null;

export type CatView = {
  pose: Pose;
  x: number; // feet position on the 1920×1080 canvas
  y: number;
  facing: 1 | -1;
  moveMs: number; // >0 while walking: duration of the current walk
  bubble: { text: string; id: number } | null;
  effect: { kind: Effect; id: number };
};

type CatApi = {
  view: CatView;
  stats: Stats;
  profile: Profile;
  setProfile: (p: Partial<Profile>) => void;
  pet: () => void;
  feed: () => void;
  play: () => void;
  mood: string;
};

/* ================================================================ tuning */

const SPEED = 0.16; // canvas px per ms while walking
const BUBBLE_GAP = 90_000; // min ms between unprompted speech bubbles
const REACT_GAP = 8_000; // min ms between task reactions
// per hour; the cat never gets sick and never drops below these floors
const DECAY = { fullness: -5, happiness: -3, energyAwake: -6, energyAsleep: 24 };
const FLOOR = { fullness: 20, happiness: 30, energy: 10 };
const clamp = (v: number, lo: number, hi = 100) => Math.max(lo, Math.min(hi, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const CHATTER = ['meong~', '*purr purr*', 'hari ini nyaman ya', 'semangat ya!', 'aku di sini kok', 'hmm… enak tiduran'];

/** Applies time passing (also catches up after the app was closed — capped, never punishing). */
function age(stats: Stats, sleeping: boolean, now = Date.now()): Stats {
  const hours = Math.min(12, Math.max(0, (now - stats.at) / 3_600_000));
  if (hours < 0.001) return stats;
  return {
    fullness: clamp(stats.fullness + DECAY.fullness * hours, FLOOR.fullness),
    happiness: clamp(stats.happiness + DECAY.happiness * hours, FLOOR.happiness),
    energy: clamp(stats.energy + (sleeping ? DECAY.energyAsleep : DECAY.energyAwake) * hours, FLOOR.energy),
    at: now,
  };
}

/* ================================================================ provider */

const Ctx = createContext<CatApi | null>(null);

export function useCat() {
  const api = useContext(Ctx);
  if (!api) throw new Error('useCat outside CatProvider');
  return api;
}

export function CatProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = usePersistentState<Stats>('cozy.cat.stats', () => ({ fullness: 80, happiness: 80, energy: 75, at: Date.now() }));
  const [profile, setProfileRaw] = usePersistentState<Profile>('cozy.cat.profile', { name: 'Mochi', coat: 'oranye', spot: 'keranjang', wander: true });
  const { rectOf, rects, isHidden } = useLayout();
  const pomo = usePomodoro();
  const [scene] = useScene();
  const [tasks] = useTasks();
  const { lastEvent } = useRewards();

  const [view, setView] = useState<CatView>(() => ({
    pose: 'sit',
    x: 0,
    y: 0,
    facing: 1,
    moveMs: 0,
    bubble: null,
    effect: { kind: null, id: 0 },
  }));

  // latest values for the scheduler (which runs outside React render)
  const live = useRef({ stats, profile, pomo, scene, view });
  live.current = { stats, profile, pomo, scene, view };

  const timer = useRef<number>(0);
  const lastBubble = useRef(0);
  const lastReact = useRef(0);
  const lastPose = useRef<Pose>('sit');
  const placed = useRef(false);

  /* ---------------- spots (follow the widgets wherever the user moved them) ---------------- */
  const spotPoint = useCallback(
    (wanted: Spot): { x: number; y: number } => {
      // a spot whose widget is hidden falls back to the basket
      const noteId = Object.keys(rects).find((k) => k.startsWith('note:') && !isHidden(k));
      const host = wanted === 'catatan' ? noteId : wanted === 'timer' ? 'pomodoro' : wanted === 'jendela' ? 'window' : 'cat';
      const spot: Spot = !host || isHidden(host) ? 'keranjang' : wanted;
      if (spot === 'catatan') {
        const id = noteId ?? 'note:n2';
        const r = rectOf(id);
        return { x: r.x + r.w * 0.6, y: r.y + 26 }; // perched on top of a note
      }
      if (spot === 'timer') {
        const r = rectOf('pomodoro');
        return { x: r.x - 24, y: r.y + r.h + 6 }; // sitting by the radio's foot
      }
      if (spot === 'jendela') {
        const r = rectOf('window');
        return { x: r.x + 96, y: r.y + 512 }; // on the window sill
      }
      const r = rectOf('cat');
      return { x: r.x + r.w / 2, y: r.y + r.h * 0.74 }; // in the basket
    },
    [rectOf, rects, isHidden],
  );

  /* ---------------- low-level actions ---------------- */
  const schedule = (ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => decideRef.current(), ms);
  };

  const say = (text: string, force = false) => {
    const now = Date.now();
    if (!force && now - lastBubble.current < BUBBLE_GAP) return;
    lastBubble.current = now;
    setView((v) => ({ ...v, bubble: { text, id: now } }));
  };

  const effect = (kind: Effect) => setView((v) => ({ ...v, effect: { kind, id: Date.now() } }));

  const act = (pose: Pose, ms: number) => {
    lastPose.current = pose;
    setView((v) => ({ ...v, pose, moveMs: 0 }));
    schedule(ms);
  };

  /** Walk to a point, then do `then` for `thenMs`. */
  const walkTo = (pt: { x: number; y: number }, then: Pose, thenMs: number, onArrive?: () => void) => {
    const v = live.current.view;
    const dist = Math.hypot(pt.x - v.x, pt.y - v.y);
    if (dist < 12) {
      onArrive?.();
      act(then, thenMs);
      return;
    }
    const ms = Math.min(7000, Math.max(600, dist / SPEED));
    lastPose.current = 'walk';
    setView((cur) => ({ ...cur, pose: 'walk', x: pt.x, y: pt.y, facing: pt.x >= cur.x ? 1 : -1, moveMs: ms }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      onArrive?.();
      act(then, thenMs);
    }, ms);
  };

  /* ---------------- the behaviour engine ---------------- */
  const decide = () => {
    // nobody is watching: curl up where we are (no walking, no chatter) and check back later
    if (isIdle()) return act('sleep', 60_000);
    // wallpaper set to "minimal" motion in Lively: the cat stays put
    if (isWallpaper() && getWallpaperOptions().motion === 'minimal') return act('sit', 60_000);
    const { stats: st, profile: pr, pomo: p, scene: sc } = live.current;
    const home = spotPoint(pr.spot);
    const running = p.status === 'running';

    // productivity companion first
    if (running && p.mode === 'focus') {
      // keep the user company by the timer, then doze off while they focus
      const at = spotPoint('timer');
      const v = live.current.view;
      if (Math.hypot(at.x - v.x, at.y - v.y) > 12) return walkTo(at, 'look', 15_000);
      return act('sleep', 60_000);
    }
    if (running && p.mode === 'long') {
      return walkTo(home, 'sleep', 60_000, () => effect('zzz')); // rest mode
    }
    if (running && p.mode === 'short') {
      if (st.energy > 18) {
        effect('yarn');
        return act('play', 6_000);
      }
      return act('sit', 10_000);
    }

    // just woke up → stretch first
    if (lastPose.current === 'sleep' && st.energy > 35) return act('stretch', 2_800);

    const v = live.current.view;
    const away = Math.hypot(home.x - v.x, home.y - v.y) > 12;
    const options: Array<[number, () => void]> = [
      [24, () => act(st.happiness < 40 ? 'sad' : 'sit', rand(10_000, 20_000))],
      [12, () => act('groom', rand(4_000, 6_500))],
      [8, () => act('look', rand(5_000, 8_000))],
      [st.energy < 30 ? 45 : sc === 'malam' ? 22 : 7, () => walkTo(home, 'sleep', rand(40_000, 90_000))],
      [pr.wander ? (away ? 22 : 12) : away ? 30 : 0, () => {
        if (away && Math.random() < 0.6) return walkTo(home, 'sit', rand(8_000, 14_000));
        const target = Math.random() < 0.35
          ? { x: rand(260, 1480), y: 1072 } // stroll along the bottom of the board
          : spotPoint(pick<Spot>(['catatan', 'timer', 'jendela', 'keranjang']));
        walkTo(target, Math.random() < 0.5 ? 'sit' : 'look', rand(6_000, 12_000));
      }],
      [st.happiness > 60 && st.energy > 45 ? 5 : 0, () => {
        effect('yarn');
        act('play', 4_500);
      }],
    ];
    let roll = Math.random() * options.reduce((a, [w]) => a + w, 0);
    for (const [w, run] of options) {
      if ((roll -= w) <= 0) {
        run();
        break;
      }
    }

    // gentle, rate-limited chatter
    if (Math.random() < 0.3) {
      if (st.fullness < 35) say('boleh minta camilan?');
      else if (st.energy < 25) say('ngantuk…');
      else say(pick(CHATTER));
    }
  };
  const decideRef = useRef(decide);
  decideRef.current = decide;

  /* ---------------- fall asleep when the app is in the background, wake when back ---------------- */
  const idleNow = useIdle();
  const wasIdle = useRef(idleNow);
  useEffect(() => {
    if (wasIdle.current === idleNow) return;
    wasIdle.current = idleNow;
    if (!placed.current) return;
    if (idleNow) {
      if (live.current.view.moveMs === 0) act('sleep', 60_000);
    } else schedule(1_200); // stretch & carry on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idleNow]);

  /* ---------------- place the cat once layout is known ---------------- */
  useEffect(() => {
    if (placed.current) return;
    placed.current = true;
    const home = spotPoint(profile.spot);
    setView((v) => ({ ...v, x: home.x, y: home.y }));
    say('halo! aku ' + profile.name, true);
    schedule(4_000);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- stats tick (once a minute) + catch-up on start ---------------- */
  useEffect(() => {
    setStats((s0) => age(s0, false));
    const id = window.setInterval(() => setStats((s0) => age(s0, live.current.view.pose === 'sleep')), 60_000);
    return () => window.clearInterval(id);
  }, [setStats]);

  /* ---------------- pomodoro reactions ---------------- */
  const prevPomo = useRef({ status: pomo.status, mode: pomo.mode });
  useEffect(() => {
    const prev = prevPomo.current;
    prevPomo.current = { status: pomo.status, mode: pomo.mode };
    if (prev.status === pomo.status && prev.mode === pomo.mode) return;
    if (pomo.status === 'running' && prev.status !== 'running') {
      if (pomo.mode === 'focus') {
        say('aku temani ya!', true);
        walkTo(spotPoint('timer'), 'look', 15_000);
      } else if (pomo.mode === 'short') {
        say('istirahat? main yuk!', true);
        effect('yarn');
        act('play', 6_000);
      } else {
        say('waktunya rebahan…', true);
        walkTo(spotPoint(live.current.profile.spot), 'sleep', 60_000, () => effect('zzz'));
      }
    } else if (pomo.status === 'done') {
      say(pomo.mode === 'focus' ? 'kerja bagus!' : 'segar lagi!', true);
      effect('hearts');
      setStats((s0) => ({ ...s0, happiness: clamp(s0.happiness + 6, 0) }));
      act('happy', 2_400);
    } else if (prev.status === 'running' && pomo.status !== 'running') {
      act('stretch', 2_800); // paused/reset: wake up gently
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pomo.status, pomo.mode]);

  /* ---------------- task completion reaction ---------------- */
  const doneCount = tasks.filter((t) => t.done).length;
  const prevDone = useRef(doneCount);
  useEffect(() => {
    const before = prevDone.current;
    prevDone.current = doneCount;
    if (doneCount <= before) return;
    if (Date.now() - lastReact.current < REACT_GAP) return;
    lastReact.current = Date.now();
    say(pick(['yay! satu tugas selesai', 'hebat!', 'mantap, lanjut!']), true);
    effect('sparkle');
    setStats((s0) => ({ ...s0, happiness: clamp(s0.happiness + 4, 0) }));
    act('happy', 2_200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneCount]);

  /* ---------------- achievements (Phase 5) ---------------- */
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.kind === 'weekly') {
      // the special one: weekly target reached
      say('target mingguan tercapai! minggu yang hebat', true);
      effect('confetti');
      setStats((s0) => ({ ...s0, happiness: clamp(s0.happiness + 10, 0) }));
      act('happy', 3_600);
    } else if (lastEvent.kind === 'focusMilestone') {
      say(`${lastEvent.count} sesi fokus hari ini! main sebentar yuk`, true);
      effect('yarn');
      act('play', 6_000);
    } else if (lastEvent.kind === 'habit') {
      if (Date.now() - lastReact.current < REACT_GAP) return;
      lastReact.current = Date.now();
      say(pick(['kebiasaan baik!', 'satu langkah kecil lagi', 'aku bangga padamu']), true);
      effect('sparkle');
      act('happy', 1_800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastEvent?.id]);

  /* ---------------- rest spot changed → walk there ---------------- */
  const prevSpot = useRef(profile.spot);
  useEffect(() => {
    if (prevSpot.current === profile.spot) return;
    prevSpot.current = profile.spot;
    walkTo(spotPoint(profile.spot), 'sit', 8_000, () => say('tempat baru, nyaman!', true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.spot]);

  /* ---------------- follow the home spot if its widget is dragged ---------------- */
  const home = spotPoint(profile.spot);
  const homeKey = `${Math.round(home.x)},${Math.round(home.y)}`;
  const prevHome = useRef(homeKey);
  useEffect(() => {
    const was = prevHome.current;
    prevHome.current = homeKey;
    if (was === homeKey || !placed.current) return;
    const v = live.current.view;
    const [ox, oy] = was.split(',').map(Number);
    // only follow if the cat was resting at the old home spot
    if (Math.hypot(v.x - ox, v.y - oy) < 14 && v.pose !== 'walk') {
      setView((cur) => ({ ...cur, x: home.x, y: home.y }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeKey]);

  /* ---------------- user interactions ---------------- */
  const pet = () => {
    const wasAsleep = live.current.view.pose === 'sleep';
    setStats((s0) => ({ ...s0, happiness: clamp(s0.happiness + 6, 0), at: s0.at }));
    effect('hearts');
    if (wasAsleep) {
      say('hmm? …purr', true);
      act('stretch', 2_600);
    } else {
      say(pick(['purrr~', 'meong!', 'lagi dong', '*nyaman*']), true);
      act('happy', 1_900);
    }
  };

  const feed = () => {
    if (live.current.stats.fullness > 92) {
      say('sudah kenyang~ makasih', true);
      act('look', 3_000);
      return;
    }
    say('nyam nyam!', true);
    effect('food');
    act('eat', 10_000); // the follow-up below takes over after 3.8 s
    window.setTimeout(() => {
      setStats((s0) => ({ ...s0, fullness: clamp(s0.fullness + 35, 0), happiness: clamp(s0.happiness + 5, 0) }));
      effect('hearts');
      act('happy', 1_800);
    }, 3_800);
  };

  const play = () => {
    if (live.current.stats.energy < 15) {
      say('ngantuk… nanti ya', true);
      effect('zzz');
      act('sleep', 45_000);
      return;
    }
    say('tangkap!', true);
    effect('yarn');
    act('play', 10_000); // the follow-up below takes over after 4.8 s
    window.setTimeout(() => {
      setStats((s0) => ({ ...s0, happiness: clamp(s0.happiness + 18, 0), energy: clamp(s0.energy - 8, FLOOR.energy), fullness: clamp(s0.fullness - 3, FLOOR.fullness) }));
      act('happy', 1_600);
    }, 4_800);
  };

  const mood =
    view.pose === 'sleep' ? 'sedang tidur nyenyak'
    : stats.fullness < 35 ? 'agak lapar'
    : stats.energy < 25 ? 'mengantuk'
    : stats.happiness > 75 ? 'sangat senang'
    : stats.happiness > 50 ? 'santai'
    : 'ingin ditemani';

  const api: CatApi = {
    view,
    stats,
    profile,
    setProfile: (p) => setProfileRaw((cur) => ({ ...cur, ...p })),
    pet,
    feed,
    play,
    mood,
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
