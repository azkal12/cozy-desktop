import { AnimatePresence, motion } from 'framer-motion';
import { STAGES, useRewards } from '../../state/rewards';
import { SCENES, useScene, type SceneKey } from '../../state/scene';
import { useUI } from '../../state/ui';
import { GrowthPlant, Pot } from '../Habits/Art';
import { Widget } from '../Widget/Widget';
import s from './WindowScene.module.css';

/** Arched window on the board; the view outside can be switched by ambience. */
export function WindowScene() {
  const [scene, setScene] = useScene();
  const rewards = useRewards();
  const { open } = useUI();
  const idx = Math.max(0, SCENES.findIndex((x) => x.key === scene));
  const go = (delta: number) => setScene(SCENES[(idx + delta + SCENES.length) % SCENES.length].key);

  return (
    <Widget id="window" bare lift={false} z={3} label="Jendela — klik untuk mengganti suasana" className={s.wrap} onActivate={() => go(1)}>
      {/* a div (not a button) so the window itself can also be grabbed and dragged */}
      <motion.div
        role="button"
        tabIndex={0}
        className={s.windowBtn}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && go(1)}
        aria-label={`Pemandangan: ${SCENES[idx].label}. Klik untuk mengganti`}
        whileHover={{ y: -4 }}
        whileTap={{ scale: 0.985 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      >
        <svg viewBox="1556 490 300 540" className={s.svg} aria-hidden>
          <defs>
            <clipPath id="w-glass">
              <path d="M1588 1000 V630 A112 112 0 0 1 1812 630 V1000Z" />
            </clipPath>
            <linearGradient id="w-frame" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#9C6E43" />
              <stop offset=".5" stopColor="#C49A6C" />
              <stop offset="1" stopColor="#96693F" />
            </linearGradient>
          </defs>
          <path d="M1570 1010 V630 A130 130 0 0 1 1830 630 V1010Z" fill="url(#w-frame)" />
          <g clipPath="url(#w-glass)">
            <AnimatePresence initial={false}>
              <motion.g key={scene} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
                <Scene name={scene} />
              </motion.g>
            </AnimatePresence>
            {/* glass sheen */}
            <path d="M1600 660 L1650 600 L1662 612 L1610 676Z" fill="#FFFFFF" opacity=".22" />
            <path d="M1600 700 L1620 676 L1626 682 L1606 706Z" fill="#FFFFFF" opacity=".18" />
          </g>
          <path d="M1588 1000 V630 A112 112 0 0 1 1812 630 V1000" fill="none" stroke="#76543A" strokeWidth="3" opacity=".5" />
          <rect x="1696" y="520" width="8" height="480" fill="url(#w-frame)" opacity=".95" />
          <rect x="1588" y="760" width="224" height="8" fill="url(#w-frame)" opacity=".95" />
          <rect x="1556" y="1000" width="288" height="18" rx="4" fill="#96693F" />
          <rect x="1556" y="1000" width="288" height="4" rx="2" fill="#C49A6C" />
        </svg>
      </motion.div>

      {/* the consistency plant: grows with rewards (Phase 5), click → garden */}
      <svg
        viewBox="1730 700 200 380"
        className={s.plant}
        role="button"
        tabIndex={0}
        data-no-drag
        aria-label={`Tanaman konsistensi: ${STAGES[rewards.stage].label}${rewards.thirsty ? ', ingin disiram' : ''}. Klik untuk melihat kebun`}
        onClick={() => open({ type: 'habits', tab: 'kebun' })}
        onKeyDown={(e) => e.key === 'Enter' && open({ type: 'habits', tab: 'kebun' })}
      >
        <title>{STAGES[rewards.stage].label}{rewards.thirsty ? ' — ingin disiram' : ''}</title>
        <GrowthPlant stage={rewards.stage} thirsty={rewards.thirsty} />
        <Pot />
      </svg>

      <div className={s.tag}>
        <button type="button" className={s.arrow} onClick={() => go(-1)} aria-label="Pemandangan sebelumnya">
          ‹
        </button>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={scene} className={s.tagText} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            {SCENES[idx].label}
          </motion.span>
        </AnimatePresence>
        <button type="button" className={s.arrow} onClick={() => go(1)} aria-label="Pemandangan berikutnya">
          ›
        </button>
      </div>
    </Widget>
  );
}

function Scene({ name }: { name: SceneKey }) {
  switch (name) {
    case 'pagi':
      return (
        <g>
          <defs>
            <linearGradient id="sc-pagi" x1="0" y1="500" x2="0" y2="860" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#BFE2EE" />
              <stop offset="1" stopColor="#F5F7E4" />
            </linearGradient>
          </defs>
          <rect x="1580" y="490" width="240" height="520" fill="url(#sc-pagi)" />
          <circle cx="1762" cy="600" r="26" fill="#F2C94C" />
          <circle cx="1762" cy="600" r="44" fill="#F2C94C" opacity=".22" />
          <ellipse cx="1640" cy="640" rx="34" ry="9" fill="#FFFFFF" />
          <ellipse cx="1660" cy="632" rx="18" ry="9" fill="#FFFFFF" />
          <path d="M1580 820 C1630 780 1680 790 1720 810 C1760 790 1800 780 1820 790 V1010 H1580Z" fill="#C7D6BD" />
          <path d="M1580 860 C1640 830 1700 850 1820 830 V1010 H1580Z" fill="#AFC4A5" />
          {[1608, 1634, 1780, 1800].map((x, i) => (
            <g key={x}>
              <rect x={x - 2} y={836 - (i % 2) * 6} width="4" height="22" fill="#76543A" />
              <circle cx={x} cy={830 - (i % 2) * 6} r={13} fill="#7F9C76" />
            </g>
          ))}
          <path d="M1580 920 C1660 900 1730 920 1820 900 V1010 H1580Z" fill="#95AF8A" />
          <path d="M1700 1010 C1702 960 1690 930 1712 900" fill="none" stroke="#F3E3C0" strokeWidth="10" strokeLinecap="round" />
        </g>
      );
    case 'mendung':
      return (
        <g>
          <defs>
            <linearGradient id="sc-mendung" x1="0" y1="500" x2="0" y2="880" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#B9C8D2" />
              <stop offset="1" stopColor="#E6E9E2" />
            </linearGradient>
          </defs>
          <rect x="1580" y="490" width="240" height="520" fill="url(#sc-mendung)" />
          {/* a pale sun peeking out behind the clouds */}
          <circle cx="1744" cy="616" r="30" fill="#FFF1C9" opacity=".75" />
          <circle cx="1744" cy="616" r="52" fill="#FFF1C9" opacity=".18" />
          <g fill="#F4F5F2">
            <ellipse cx="1724" cy="640" rx="54" ry="18" />
            <ellipse cx="1760" cy="628" rx="34" ry="20" />
            <ellipse cx="1694" cy="634" rx="26" ry="14" />
          </g>
          <g fill="#DCE2E4">
            <ellipse cx="1632" cy="594" rx="44" ry="14" />
            <ellipse cx="1654" cy="584" rx="26" ry="14" />
            <ellipse cx="1650" cy="716" rx="60" ry="14" />
            <ellipse cx="1782" cy="736" rx="40" ry="10" />
          </g>
          <path d="M1580 830 C1630 796 1690 806 1730 822 C1770 806 1800 798 1820 804 V1010 H1580Z" fill="#B7C6AE" />
          <path d="M1580 868 C1640 842 1700 858 1820 840 V1010 H1580Z" fill="#9FB495" />
          {[1612, 1638, 1786].map((x, i) => (
            <g key={x}>
              <rect x={x - 2} y={846 - (i % 2) * 6} width="4" height="22" fill="#76543A" />
              <circle cx={x} cy={840 - (i % 2) * 6} r={13} fill="#7F9C76" />
            </g>
          ))}
          <path d="M1580 926 C1660 906 1730 924 1820 906 V1010 H1580Z" fill="#8AA27F" />
          <g stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity=".35" fill="none">
            <path d="M1600 770 q20 -6 40 0" />
            <path d="M1740 790 q18 -5 36 0" />
          </g>
        </g>
      );
    case 'hujan':
      return (
        <g>
          <defs>
            <linearGradient id="sc-hujan" x1="0" y1="500" x2="0" y2="860" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#93A9B4" />
              <stop offset="1" stopColor="#CBD5D2" />
            </linearGradient>
          </defs>
          <rect x="1580" y="490" width="240" height="520" fill="url(#sc-hujan)" />
          <g fill="#7D93A0">
            <ellipse cx="1650" cy="600" rx="60" ry="22" />
            <ellipse cx="1700" cy="588" rx="40" ry="24" />
            <ellipse cx="1770" cy="630" rx="56" ry="18" />
          </g>
          <path d="M1580 840 C1640 810 1700 830 1820 812 V1010 H1580Z" fill="#8FA392" />
          <path d="M1580 900 C1660 880 1730 900 1820 884 V1010 H1580Z" fill="#788F7D" />
          <rect x="1640" y="900" width="36" height="28" fill="#E8DCC8" />
          <path d="M1634 902 L1658 882 L1682 902Z" fill="#76543A" />
          <rect x="1652" y="908" width="10" height="10" fill="#F2C94C" />
          <ellipse cx="1740" cy="968" rx="44" ry="8" fill="#A9C2CC" opacity=".7" />
          <g className={s.rain} stroke="#EAF3F6" strokeWidth="2" strokeLinecap="round" opacity=".75">
            {Array.from({ length: 36 }, (_, k) => {
              const x = 1584 + ((k * 37) % 236);
              const y = 470 + ((k * 89) % 560);
              return <line key={k} x1={x} y1={y} x2={x - 5} y2={y + 18} />;
            })}
          </g>
        </g>
      );
    case 'malam':
      return (
        <g>
          <defs>
            <linearGradient id="sc-malam" x1="0" y1="500" x2="0" y2="880" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#223554" />
              <stop offset="1" stopColor="#4F628A" />
            </linearGradient>
          </defs>
          <rect x="1580" y="490" width="240" height="520" fill="url(#sc-malam)" />
          <circle cx="1756" cy="610" r="24" fill="#FFF4DC" />
          <circle cx="1768" cy="602" r="22" fill="#2B4063" />
          <g className={s.stars} fill="#FFF4DC">
            {[[1610, 580], [1650, 630], [1700, 566], [1630, 700], [1790, 690], [1680, 680], [1730, 720], [1606, 760]].map(([x, y], k) => (
              <circle key={k} cx={x} cy={y} r={k % 3 === 0 ? 2.6 : 1.7} style={{ animationDelay: `${k * 0.45}s` }} />
            ))}
          </g>
          <path d="M1580 850 C1640 820 1700 840 1820 820 V1010 H1580Z" fill="#33495A" />
          <path d="M1580 910 C1660 890 1730 910 1820 894 V1010 H1580Z" fill="#283C4A" />
          <rect x="1728" y="900" width="38" height="30" fill="#4A5E6C" />
          <path d="M1722 902 L1747 880 L1772 902Z" fill="#1E2E3A" />
          <rect x="1741" y="908" width="12" height="12" fill="#F2C94C" />
          <circle cx="1747" cy="914" r="18" fill="#F2C94C" opacity=".18" />
        </g>
      );
    default:
      return (
        <g>
          <defs>
            <linearGradient id="sc-senja" x1="0" y1="500" x2="0" y2="790" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#F5A99A" />
              <stop offset=".55" stopColor="#FBC98A" />
              <stop offset="1" stopColor="#FFE3A6" />
            </linearGradient>
            <linearGradient id="sc-sea" x1="0" y1="790" x2="0" y2="1000" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#7DB9CB" />
              <stop offset="1" stopColor="#4F8EA4" />
            </linearGradient>
          </defs>
          <rect x="1580" y="490" width="240" height="520" fill="url(#sc-senja)" />
          <circle cx="1700" cy="790" r="44" fill="#FFF1C9" />
          <circle cx="1700" cy="790" r="78" fill="#FFF1C9" opacity=".3" />
          <ellipse cx="1650" cy="660" rx="40" ry="8" fill="#FFFFFF" opacity=".5" />
          <ellipse cx="1764" cy="700" rx="34" ry="6" fill="#FFFFFF" opacity=".45" />
          <rect x="1580" y="790" width="240" height="220" fill="url(#sc-sea)" />
          <g stroke="#FFE3A6" strokeWidth="4" strokeLinecap="round" opacity=".85">
            <line x1="1666" y1="810" x2="1734" y2="810" />
            <line x1="1678" y1="830" x2="1722" y2="830" />
            <line x1="1688" y1="850" x2="1712" y2="850" />
          </g>
          <path d="M1588 920 C1640 900 1700 930 1812 910 V1010 H1588Z" fill="#F3D7A8" />
        </g>
      );
  }
}
