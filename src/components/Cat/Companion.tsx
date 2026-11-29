import { isWallpaper } from '../../lib/storage';
import { useWallpaperOptions } from '../../wallpaper/options';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/cx';
import { useCat } from '../../state/cat';
import { useUI } from '../../state/ui';
import { CatSprite } from './CatSprite';
import s from './Companion.module.css';

const W = 150;
const H = 132;

/** The cat companion walking around on top of the board. */
export function Companion() {
  const { view, profile, pet, feed, play, stats } = useCat();
  const wpOpts = useWallpaperOptions();
  const wallpaper = isWallpaper();
  const { open } = useUI();
  const [menu, setMenu] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // speech bubble lifetime
  useEffect(() => {
    if (!view.bubble) return;
    setBubble(view.bubble.text);
    const t = window.setTimeout(() => setBubble(null), 3200);
    return () => window.clearTimeout(t);
  }, [view.bubble]);

  // quick menu closes on outside click or after a while
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && setMenu(false);
    const t = window.setTimeout(() => setMenu(false), 7000);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.clearTimeout(t);
    };
  }, [menu]);

  const walking = view.moveMs > 0 && view.pose === 'walk';

  // not placed yet (layout not measured) — render nothing instead of flashing at (0,0)
  if (view.x === 0 && view.y === 0) return null;
  if (wallpaper && !wpOpts.showCat) return null; // hidden from Lively's Customise panel

  return (
    <div
      ref={wrapRef}
      className={s.cat}
      // Movement is a plain CSS transform transition: it runs on the compositor,
      // with no JavaScript per frame (cheaper than a JS-driven animation).
      style={{
        width: W,
        height: H,
        left: 0,
        top: 0,
        transform: `translate3d(${view.x - W / 2}px, ${view.y - H + 4}px, 0)`,
        // walking moves in 50 ms steps (20 fps, on the legs' 100 ms grid) instead of 60 fps:
        // each frame re-composites the whole screen, which matters for a 1080p wallpaper
        transition: walking ? `transform ${view.moveMs}ms steps(${Math.max(1, Math.round(view.moveMs / 50))})` : 'transform 250ms steps(5)',
      }}
      data-pose={view.pose}
      data-effect={view.effect.kind ?? undefined}
    >
      <button
        type="button"
        className={s.hit}
        aria-label={`${profile.name} — klik untuk mengelus`}
        title={`${profile.name} · klik untuk mengelus`}
        onClick={() => {
          pet();
          setMenu(true);
        }}
      >
        <div className={s.flip} style={{ transform: `scaleX(${view.facing})` }}>
          <CatSprite pose={view.pose} coat={profile.coat} />
        </div>
      </button>

      {/* effects */}
      <AnimatePresence>
        {view.effect.kind === 'hearts' && <Hearts key={view.effect.id} />}
        {view.effect.kind === 'sparkle' && <Sparkles key={view.effect.id} />}
        {view.effect.kind === 'confetti' && <Confetti key={view.effect.id} />}
      </AnimatePresence>
      {view.pose === 'sleep' && <Zzz />}
      {view.pose === 'play' && <Yarn facing={view.facing} />}

      {/* speech bubble */}
      <AnimatePresence>
        {bubble && !menu && (
          <motion.div className={s.bubbleWrap} initial={{ opacity: 0, y: 8, scale: 0.85 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} key={bubble}>
            <span className={s.bubble}>{bubble}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* quick actions */}
      <AnimatePresence>
        {menu && (
          <motion.div className={s.menu} initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.95 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }}>
            <div className={s.menuHead}>
              <b>{profile.name}</b>
              <MiniBars fullness={stats.fullness} happiness={stats.happiness} energy={stats.energy} />
            </div>
            <div className={s.menuRow}>
              <button type="button" onClick={() => { feed(); setMenu(false); }}>
                <FishIcon /> makan
              </button>
              <button type="button" onClick={() => { play(); setMenu(false); }}>
                <YarnIcon /> main
              </button>
              <button type="button" onClick={() => { open({ type: 'cat' }); setMenu(false); }}>
                <PawIcon /> status
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FishIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M3 12 C7 6 15 6 18 12 C15 18 7 18 3 12Z" fill="#A9D6E5" stroke="#4A7F92" strokeWidth="1.6" />
      <path d="M18 12 L22 8 V16Z" fill="#A9D6E5" stroke="#4A7F92" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="8" cy="11" r="1.3" fill="#4A3626" />
    </svg>
  );
}

export function YarnIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <circle cx="12" cy="12" r="8.5" fill="#F2B5B5" stroke="#C97C7C" strokeWidth="1.6" />
      <path d="M5 10 Q12 15 19 8 M5 15 Q12 19 19 13" fill="none" stroke="#C97C7C" strokeWidth="1.4" />
    </svg>
  );
}

export function PawIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="#F28C45">
      <ellipse cx="12" cy="16" rx="5" ry="4" />
      <circle cx="6" cy="10" r="2.2" />
      <circle cx="10" cy="6.5" r="2.2" />
      <circle cx="14" cy="6.5" r="2.2" />
      <circle cx="18" cy="10" r="2.2" />
    </svg>
  );
}

function MiniBars({ fullness, happiness, energy }: { fullness: number; happiness: number; energy: number }) {
  return (
    <div className={s.mini}>
      {[
        ['kenyang', fullness, '#F28C45'],
        ['senang', happiness, '#E68A9A'],
        ['energi', energy, '#6FA9BE'],
      ].map(([label, v, color]) => (
        <span key={label as string} title={`${label}: ${Math.round(v as number)}%`} className={s.miniBar}>
          <i style={{ width: `${v}%`, background: color as string }} />
        </span>
      ))}
    </div>
  );
}

function Hearts() {
  return (
    <div className={s.fx} aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 18"
          className={s.heart}
          style={{ left: 50 + i * 22 }}
          initial={{ opacity: 0, y: 10, scale: 0.6 }}
          animate={{ opacity: [0, 1, 0], y: -46 - i * 8, scale: 1 }}
          transition={{ duration: 1.3, delay: i * 0.15, ease: 'easeOut' }}
        >
          <path d="M10 16 C10 16 2 11 2 6 A4 4 0 0 1 10 4.5 A4 4 0 0 1 18 6 C18 11 10 16 10 16Z" fill={i === 1 ? '#F2B5B5' : '#F28C45'} />
        </motion.svg>
      ))}
    </div>
  );
}

function Sparkles() {
  return (
    <div className={s.fx} aria-hidden>
      {[[20, 20], [118, 14], [70, -6], [130, 60], [10, 70]].map(([x, y], i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 20"
          className={s.spark}
          style={{ left: x, top: y }}
          initial={{ opacity: 0, scale: 0.3, rotate: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0.3, 1.1, 0.6], rotate: 90 }}
          transition={{ duration: 1.1, delay: i * 0.08 }}
        >
          <path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5Z" fill={i % 2 ? '#F2C94C' : '#FFFBF1'} />
        </motion.svg>
      ))}
    </div>
  );
}

const CONFETTI = ['#F2B5B5', '#A9D6E5', '#AFC4A5', '#F2C94C', '#F9C99F', '#FFF4DC'];

/** Weekly-target celebration: a short burst of paper scraps (12 pieces, ~1.8 s). */
function Confetti() {
  return (
    <div className={s.fx} aria-hidden>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <motion.i
            key={i}
            className={s.confetti}
            style={{ background: CONFETTI[i % CONFETTI.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x: Math.cos(a) * (70 + (i % 3) * 18), y: [0, Math.sin(a) * 60 - 50, 90], opacity: [1, 1, 0], rotate: 220 + i * 30 }}
            transition={{ duration: 1.8, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

function Zzz() {
  return (
    <div className={s.zzz} aria-hidden>
      <span>z</span>
      <span>z</span>
      <span>Z</span>
    </div>
  );
}

function Yarn({ facing }: { facing: 1 | -1 }) {
  return (
    <svg viewBox="0 0 34 34" className={cx(s.yarn, facing === -1 && s.yarnLeft)} aria-hidden>
      <circle cx="17" cy="17" r="13" fill="#F2B5B5" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M7 12 Q17 20 27 10 M6 20 Q17 26 28 18 M12 6 Q18 17 14 29" fill="none" stroke="#D98C8C" strokeWidth="1.8" />
      <path d="M29 22 Q36 30 30 33" fill="none" stroke="#D98C8C" strokeWidth="1.8" />
    </svg>
  );
}
