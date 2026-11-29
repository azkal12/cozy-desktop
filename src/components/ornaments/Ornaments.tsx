import type { CSSProperties } from 'react';

/** Small scrapbook ornaments shared by the widgets. */

export function WashiTape({ color = 'pink', style, width = 96 }: { color?: 'pink' | 'sky' | 'sage' | 'yellow'; style?: CSSProperties; width?: number }) {
  const fills = {
    pink: ['#F7C9C9', '#F2B5B5'],
    sky: ['#C4E4EE', '#A9D6E5'],
    sage: ['#C9D8C0', '#AFC4A5'],
    yellow: ['#FBE3A0', '#F2C94C'],
  }[color];
  return (
    <svg width={width} height="30" viewBox={`0 0 ${width} 30`} style={{ position: 'absolute', pointerEvents: 'none', ...style }} aria-hidden>
      <path
        d={`M3 4 L${width - 4} 2 L${width - 1} 8 L${width - 5} 14 L${width - 1} 21 L${width - 4} 28 L4 27 L1 21 L5 15 L1 9Z`}
        fill={fills[0]}
        opacity=".88"
      />
      <g stroke={fills[1]} strokeWidth="5" opacity=".7">
        {Array.from({ length: Math.ceil(width / 16) }, (_, i) => (
          <line key={i} x1={8 + i * 16} y1="4" x2={i * 16} y2="27" />
        ))}
      </g>
    </svg>
  );
}

export function PaperClip({ style, color = '#9C9387' }: { style?: CSSProperties; color?: string }) {
  return (
    <svg width="34" height="74" viewBox="0 0 34 74" style={{ position: 'absolute', pointerEvents: 'none', ...style }} aria-hidden>
      <path
        d="M10 26 V56 A7 7 0 0 0 24 56 V14 A11 11 0 0 0 2 14 V58 A15 15 0 0 0 32 58 V24"
        fill="none"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M10 26 V56 A7 7 0 0 0 24 56" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity=".5" />
    </svg>
  );
}

export function Pin({ color = '#F28C45', style }: { color?: string; style?: CSSProperties }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" style={{ position: 'absolute', pointerEvents: 'none', ...style }} aria-hidden>
      <ellipse cx="15" cy="17" rx="8" ry="4.5" fill="#6B3A0E" opacity=".25" />
      <circle cx="13" cy="12" r="9" fill={color} />
      <circle cx="10" cy="9" r="3" fill="#FFFFFF" opacity=".55" />
    </svg>
  );
}
