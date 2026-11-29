import type { ReactElement } from 'react';
import type { HabitIcon as Icon } from '../../state/habits';

/* ------------------------------------------------------------------ habit icons */

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICON_PATHS: Record<Icon, ReactElement> = {
  book: (
    <g {...P}>
      <path d="M4 5.5 C7 4.5 10 4.8 12 6.5 C14 4.8 17 4.5 20 5.5 V18.5 C17 17.5 14 17.8 12 19.5 C10 17.8 7 17.5 4 18.5 Z" />
      <path d="M12 6.5 V19.5" />
    </g>
  ),
  run: (
    <g {...P}>
      <path d="M4 16 C4 14 6 13 8 13.5 L13 15 C15 15.5 17 14.5 18 13 L20 14 V17 C20 18 19 19 18 19 H6 C5 19 4 18 4 17 Z" />
      <path d="M9 13.8 L10 11 M12 14.5 L13 11.5" />
    </g>
  ),
  language: (
    <g {...P}>
      <path d="M4 6 H14 V14 H9 L6 17 V14 H4 Z" />
      <path d="M11 10 H20 V17 H18 V20 L15 17 H11" />
      <path d="M7 9 H11 M9 8 V9 C9 11 8 12 7 12.5" />
    </g>
  ),
  sunrise: (
    <g {...P}>
      <path d="M6 16 A6 6 0 0 1 18 16" />
      <path d="M3 19 H21 M12 4 V7 M5 9 L7 10.5 M19 9 L17 10.5" />
    </g>
  ),
  prayer: (
    <g {...P}>
      <path d="M15 4 A7 7 0 1 0 19.5 16 A5.5 5.5 0 1 1 15 4 Z" />
      <path d="M18 6 L18.6 7.4 L20 8 L18.6 8.6 L18 10 L17.4 8.6 L16 8 L17.4 7.4 Z" fill="currentColor" strokeWidth="1" />
    </g>
  ),
  phone: (
    <g {...P}>
      <rect x="7" y="3.5" width="10" height="17" rx="2.5" />
      <path d="M10.5 17.5 H13.5" />
      <path d="M4 4 L20 20" />
    </g>
  ),
  moon: (
    <g {...P}>
      <path d="M16 4 A8 8 0 1 0 20 15 A6.5 6.5 0 0 1 16 4 Z" />
      <path d="M6 5 H9 L6 8 H9" strokeWidth="1.6" />
    </g>
  ),
  water: (
    <g {...P}>
      <path d="M12 3.5 C12 3.5 6 10 6 14 A6 6 0 0 0 18 14 C18 10 12 3.5 12 3.5 Z" />
      <path d="M9.5 14.5 A2.5 2.5 0 0 0 12 17" />
    </g>
  ),
  heart: (
    <g {...P}>
      <path d="M12 19.5 C12 19.5 4 14.5 4 9 A4 4 0 0 1 12 7.5 A4 4 0 0 1 20 9 C20 14.5 12 19.5 12 19.5 Z" />
    </g>
  ),
  pencil: (
    <g {...P}>
      <path d="M5 19 L6 15 L16 5 L19 8 L9 18 Z" />
      <path d="M14 7 L17 10" />
    </g>
  ),
};

export const ICONS = Object.keys(ICON_PATHS) as Icon[];

export function HabitIcon({ icon, size = 22 }: { icon: Icon; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {ICON_PATHS[icon]}
    </svg>
  );
}

export function Drop({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden>
      <path d="M8 1.5 C8 1.5 3 7 3 10 A5 5 0 0 0 13 10 C13 7 8 1.5 8 1.5 Z" fill="#A9D6E5" stroke="#4A8BA2" strokeWidth="1.2" />
      <path d="M6 10.5 A2 2 0 0 0 8 12.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function Flame({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden>
      <path d="M8 1.5 C9 4.5 13 6 12.5 10.5 A4.5 4.5 0 0 1 3.5 10.5 C3.5 8 5.5 7 6 5 C7 6.5 7.5 7 8 7.5 C8.5 5.5 8.3 3.5 8 1.5 Z" fill="#F28C45" />
      <path d="M8 9 C9 10 10 11 9.6 12.4 A1.8 1.8 0 0 1 6.4 12.4 C6.2 11.3 7.3 10.6 8 9 Z" fill="#FDE68A" />
    </svg>
  );
}

/* ------------------------------------------------------------------ growth plant */

type Leaf = [x: number, y: number, rot: number, s: number, c: number];
const GREENS = ['#7F9C76', '#95AF8A', '#AFC4A5', '#BCD0B2', '#6E8A66'];

// one leaf shape, base at origin, pointing up
const LEAF_SCALE = 1.6; // leaves read well against the big pot
const LEAF = 'M0 0 C-24 -10 -27 -38 0 -58 C27 -38 24 -10 0 0Z';

const STAGE_ART: Array<{ stems: string[]; leaves: Leaf[]; flower?: boolean }> = [
  // 0 seedling
  { stems: ['M1842 898 C1842 884 1843 874 1842 866'], leaves: [[1842, 868, -55, 0.42, 2], [1842, 868, 55, 0.42, 1]] },
  // 1 small plant
  {
    stems: ['M1842 898 C1840 870 1844 846 1842 826', 'M1842 870 C1830 862 1822 858 1814 856', 'M1842 858 C1854 852 1862 848 1870 846'],
    leaves: [[1842, 828, -10, 0.55, 2], [1816, 858, -60, 0.5, 0], [1868, 848, 60, 0.5, 1], [1842, 880, -80, 0.42, 3], [1842, 880, 80, 0.42, 1]],
  },
  // 2 growing plant
  {
    stems: ['M1842 898 C1838 850 1846 800 1842 764', 'M1842 850 C1824 838 1808 830 1796 826', 'M1842 820 C1860 806 1874 798 1886 794', 'M1842 790 C1830 780 1822 772 1816 764'],
    leaves: [[1842, 766, 0, 0.72, 2], [1798, 828, -64, 0.66, 0], [1884, 796, 62, 0.68, 1], [1818, 766, -30, 0.58, 3], [1842, 870, -86, 0.55, 1], [1842, 872, 86, 0.5, 0], [1862, 812, 40, 0.5, 4]],
  },
  // 3 mature plant
  {
    stems: ['M1842 898 C1836 830 1848 760 1842 716', 'M1842 860 C1818 846 1798 838 1780 834', 'M1842 828 C1866 812 1884 802 1902 798', 'M1842 790 C1822 776 1808 764 1798 752', 'M1842 756 C1858 744 1870 734 1880 724'],
    leaves: [
      [1842, 718, 0, 0.82, 2], [1782, 836, -66, 0.78, 0], [1900, 800, 64, 0.8, 1], [1800, 754, -34, 0.7, 3], [1878, 726, 36, 0.7, 2],
      [1842, 878, -88, 0.62, 1], [1842, 880, 88, 0.58, 0], [1820, 812, -50, 0.56, 4], [1866, 778, 50, 0.56, 3],
    ],
    flower: true,
  },
];

/**
 * The consistency plant in the terracotta pot. Drawn in the board's canvas coordinates
 * (the pot sits at x≈1764–1920, y≈896–1060). `thirsty` only droops the leaves a little.
 */
export function GrowthPlant({ stage, thirsty }: { stage: number; thirsty?: boolean }) {
  const art = STAGE_ART[Math.max(0, Math.min(3, stage))];
  return (
    <g>
      <g fill="none" stroke="#6E8A66" strokeWidth={stage >= 2 ? 6 : 4.5} strokeLinecap="round">
        {art.stems.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      {art.leaves.map(([x, y, rot, sc, c], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${rot + (thirsty ? Math.sign(rot || 1) * 14 : 0)}) scale(${sc * LEAF_SCALE})`}>
          <path d={LEAF} fill={thirsty ? '#B9C2A0' : GREENS[c]} />
          <path d="M0 -4 V-46" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="2" fill="none" />
        </g>
      ))}
      {art.flower && (
        <g transform="translate(1842 700) scale(1.3)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-12" rx="7" ry="12" fill="#F2B5B5" transform={`rotate(${a})`} />
          ))}
          <circle r="7" fill="#F2C94C" />
        </g>
      )}
      {/* soil */}
      <ellipse cx="1842" cy="900" rx="62" ry="6" fill="#5E4230" />
    </g>
  );
}

/** Pot only (shared by the window scene and the garden view). */
export function Pot() {
  return (
    <g>
      <path d="M1772 904 H1912 L1896 1060 H1788Z" fill="#F28C45" />
      <path d="M1772 904 H1800 L1812 1060 H1788Z" fill="#FFFFFF" opacity=".12" />
      <rect x="1764" y="896" width="156" height="22" rx="6" fill="#D96F2E" />
      <path d="M1784 960 H1900" stroke="#FFF4DC" strokeWidth="4" opacity=".6" strokeDasharray="10 10" />
    </g>
  );
}
