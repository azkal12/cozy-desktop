import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { usePersistentState } from '../../lib/storage';
import s from './Decor.module.css';

/**
 * Fixed scrapbook decorations drawn straight onto the board (behind widgets):
 * the top shelf (plant, print, books, pencils, cactus, candle), a loose pencil
 * and a flower doodle. The candle and the plant react to clicks.
 */
export function Decor() {
  const [lit, setLit] = usePersistentState('cozy.candle', true);
  const [wiggle, setWiggle] = useState(0);
  const [hearts, setHearts] = useState<number[]>([]);

  const waterPlant = () => {
    setWiggle((w) => w + 1);
    const id = Date.now();
    setHearts((h) => [...h, id]);
    window.setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1200);
  };

  return (
    <svg className={s.decor} viewBox="0 0 1920 1080" aria-hidden>
      <defs>
        <linearGradient id="d-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B98558" />
          <stop offset=".5" stopColor="#96693F" />
          <stop offset="1" stopColor="#76543A" />
        </linearGradient>
        <linearGradient id="d-terra" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D96F2E" />
          <stop offset=".45" stopColor="#F28C45" />
          <stop offset="1" stopColor="#CF6A2E" />
        </linearGradient>
        <radialGradient id="d-glow">
          <stop offset="0" stopColor="#FFE3A0" stopOpacity=".75" />
          <stop offset="1" stopColor="#FFE3A0" stopOpacity="0" />
        </radialGradient>
        <filter id="d-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="1" dy="5" stdDeviation="4" floodColor="#6B3A0E" floodOpacity=".3" />
        </filter>
      </defs>

      {/* ---------------- top shelf ---------------- */}
      <g transform="translate(-140 32)">
        <path d="M330 272 H352 V300 L330 286Z" fill="#76543A" />
        <path d="M948 272 H970 V286 L948 300Z" fill="#76543A" />

        {/* plant — click to "water" */}
        <g className={s.interactive} onClick={waterPlant}>
          <title>Siram tanaman</title>
          <motion.g
            key={wiggle}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
            animate={wiggle ? { rotate: [0, -6, 5, -3, 0] } : undefined}
            transition={{ duration: 0.7 }}
            filter="url(#d-shadow)"
          >
            <path d="M352 196 C330 170 300 150 286 120 C312 128 340 150 356 186Z" fill="#7F9C76" />
            <path d="M360 192 C356 154 362 120 380 96 C390 130 382 164 368 194Z" fill="#AFC4A5" />
            <path d="M368 196 C392 166 420 150 452 146 C440 172 410 190 374 200Z" fill="#95AF8A" />
            <path d="M350 200 C326 196 300 200 280 186 C300 176 330 182 352 194Z" fill="#BCD0B2" />
            <path d="M372 200 C396 192 424 196 440 182 C430 204 400 210 374 206Z" fill="#7F9C76" />
          </motion.g>
          <g filter="url(#d-shadow)">
            <path d="M322 198 H408 L398 250 H332Z" fill="url(#d-terra)" />
            <rect x="316" y="192" width="98" height="14" rx="4" fill="#D96F2E" />
          </g>
          <AnimatePresence>
            {hearts.map((h) => (
              <motion.path
                key={h}
                d="M366 104 C366 98 358 95 354 101 C350 95 342 98 342 104 C342 112 354 118 354 118 C354 118 366 112 366 104Z"
                fill="#A9D6E5"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: [0, 1, 0], y: -30 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.1 }}
              />
            ))}
          </AnimatePresence>
        </g>

        {/* framed print */}
        <g filter="url(#d-shadow)" transform="rotate(-4 470 250)">
          <rect x="430" y="150" width="96" height="100" rx="4" fill="#FFFBF1" />
          <rect x="440" y="160" width="76" height="72" fill="#F2B5B5" />
          <circle cx="478" cy="206" r="16" fill="#FFF4DC" />
          <path d="M440 232 V212 C456 204 470 214 486 206 C498 200 508 206 516 210 V232Z" fill="#A9D6E5" />
        </g>
        {/* books */}
        <g filter="url(#d-shadow)">
          <rect x="548" y="168" width="24" height="82" rx="2" fill="#F28C45" />
          <rect x="572" y="178" width="20" height="72" rx="2" fill="#FFFBF1" />
          <rect x="592" y="160" width="26" height="90" rx="2" fill="#6FA9BE" />
          <rect x="618" y="182" width="18" height="68" rx="2" fill="#F2B5B5" />
          <g transform="rotate(14 636 250)">
            <rect x="636" y="176" width="20" height="74" rx="2" fill="#76543A" />
          </g>
          <path d="M548 184 H572 M592 176 H618 M548 236 H572 M592 236 H618" stroke="#FFFFFF" strokeWidth="2.5" opacity=".45" />
        </g>
        {/* pencil cup */}
        <g filter="url(#d-shadow)">
          <path d="M708 180 L700 128" stroke="#F2C94C" strokeWidth="7" strokeLinecap="round" />
          <path d="M720 180 L726 120" stroke="#6FA9BE" strokeWidth="7" strokeLinecap="round" />
          <path d="M732 180 L748 134" stroke="#F28C45" strokeWidth="7" strokeLinecap="round" />
          <path d="M700 128 L697 116" stroke="#4A3626" strokeWidth="3" strokeLinecap="round" />
          <path d="M726 120 L727 110" stroke="#4A3626" strokeWidth="3" strokeLinecap="round" />
          <rect x="690" y="176" width="64" height="74" rx="10" fill="#FFFBF1" />
          <path d="M690 206 H754" stroke="#F2B5B5" strokeWidth="10" />
        </g>
        {/* cactus */}
        <g filter="url(#d-shadow)">
          <rect x="796" y="150" width="34" height="70" rx="17" fill="#95AF8A" />
          <rect x="776" y="172" width="18" height="34" rx="9" fill="#95AF8A" />
          <path d="M790 196 H800" stroke="#95AF8A" strokeWidth="10" strokeLinecap="round" />
          <path d="M806 166 V206 M820 162 V210" stroke="#7F9C76" strokeWidth="2" opacity=".7" />
          <circle cx="813" cy="148" r="6" fill="#F2B5B5" />
          <path d="M786 206 H840 L832 250 H794Z" fill="#A9D6E5" />
        </g>
        {/* jar candle — click to light / blow out */}
        <g className={s.interactive} onClick={() => setLit((v) => !v)}>
          <title>{lit ? 'Tiup lilin' : 'Nyalakan lilin'}</title>
          {lit && <circle cx="900" cy="186" r="56" fill="url(#d-glow)" className={s.glow} />}
          <g filter="url(#d-shadow)">
            <rect x="874" y="186" width="52" height="64" rx="10" fill="#FFF4DC" opacity=".9" />
            <rect x="874" y="210" width="52" height="40" rx="8" fill="#F2C94C" />
            <path d="M900 206 V196" stroke="#4A3626" strokeWidth="2" />
            {lit ? (
              <path className={s.flame} d="M900 194 C894 186 900 176 902 172 C906 180 908 188 900 194Z" fill="#F28C45" />
            ) : (
              <path d="M900 194 C896 186 904 182 900 174" fill="none" stroke="#C9C4BA" strokeWidth="1.6" opacity=".7" />
            )}
            <rect x="870" y="180" width="60" height="10" rx="4" fill="#96693F" />
          </g>
        </g>
        {/* plank */}
        <rect x="290" y="250" width="720" height="24" rx="4" fill="url(#d-wood)" filter="url(#d-shadow)" />
        <rect x="290" y="250" width="720" height="4" rx="2" fill="#D3A57A" />
      </g>

      {/* ---------------- loose pencil + flower doodle ---------------- */}
      <g transform="rotate(-62 1018 980)" filter="url(#d-shadow)">
        <rect x="940" y="972" width="150" height="16" rx="3" fill="#F2C94C" />
        <rect x="940" y="972" width="150" height="5" fill="#FFE59A" />
        <rect x="926" y="972" width="16" height="16" rx="3" fill="#F2B5B5" />
        <rect x="940" y="972" width="8" height="16" fill="#C9C4BA" />
        <path d="M1090 972 L1114 980 L1090 988Z" fill="#F3D7A8" />
        <path d="M1106 977 L1114 980 L1106 983Z" fill="#4A3626" />
      </g>
      <g>
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="1532" cy="1031" rx="6" ry="11" fill="#FFFBF1" transform={`rotate(${a} 1532 1042)`} />
        ))}
        <circle cx="1532" cy="1042" r="5" fill="#F2C94C" />
      </g>
    </svg>
  );
}
