import { useCat } from '../../state/cat';
import { useUI } from '../../state/ui';
import { Widget } from '../Widget/Widget';
import s from './CatBed.module.css';

/** The cat's basket — a draggable board object; also the default resting spot. Click for the cat's status. */
export function CatBed() {
  const { profile } = useCat();
  const { open } = useUI();
  return (
    <Widget id="cat" bare z={2} label={`Keranjang ${profile.name} — klik untuk status kucing`} className={s.bed} onActivate={() => open({ type: 'cat' })}>
      <svg viewBox="0 0 176 182" className={s.art} aria-hidden>
        <defs>
          <linearGradient id="bed-felt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#BCCDB2" />
            <stop offset="1" stopColor="#8FA884" />
          </linearGradient>
          <radialGradient id="bed-cushion" cx=".5" cy=".4" r=".6">
            <stop offset="0" stopColor="#FFFBF1" />
            <stop offset="1" stopColor="#EFE2CC" />
          </radialGradient>
        </defs>
        <ellipse cx="88" cy="166" rx="82" ry="10" fill="#6B3A0E" opacity=".18" />
        {/* sticker edge */}
        <path d="M8 120 C8 96 44 86 88 86 C132 86 168 96 168 120 L162 150 C158 164 128 170 88 170 C48 170 18 164 14 150 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
        <ellipse cx="88" cy="118" rx="80" ry="30" fill="#A3B898" />
        <ellipse cx="88" cy="122" rx="64" ry="20" fill="#7F9C76" />
        <ellipse cx="88" cy="125" rx="62" ry="17" fill="url(#bed-cushion)" />
        <path d="M8 120 A80 30 0 0 0 168 120 L162 150 C158 164 128 170 88 170 C48 170 18 164 14 150 Z" fill="url(#bed-felt)" />
        <path d="M24 146 C54 160 122 160 152 146" fill="none" stroke="#FFFBF1" strokeWidth="2.5" strokeDasharray="5 6" opacity=".7" />
        {/* name tag */}
        <g transform="rotate(-6 132 152)">
          <rect x="112" y="140" width="56" height="24" rx="8" fill="#FFFBF1" stroke="#F28C45" strokeWidth="2" />
          <text x="140" y="157" textAnchor="middle" className={s.tag}>
            {profile.name.slice(0, 8)}
          </text>
        </g>
      </svg>
    </Widget>
  );
}
