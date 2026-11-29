

import { useLayout } from '../../layout/LayoutContext';
import { useUI } from '../../state/ui';
import { useCreateNote } from '../StickyNotes/StickyNotes';
import { Widget } from '../Widget/Widget';
import s from './Objects.module.css';

const shadow = (
  <filter id="o-shadow" x="-30%" y="-30%" width="160%" height="170%">
    <feDropShadow dx="1" dy="5" stdDeviation="4" floodColor="#6B3A0E" floodOpacity=".3" />
  </filter>
);

/** The three photo artworks, shared with the enlarged polaroid view. */
export function PhotoArt({ index }: { index: number }) {
  if (index === 0)
    return (
      <g>
        <rect x="0" y="0" width="84" height="84" fill="#F2C94C" />
        <circle cx="60" cy="26" r="12" fill="#FFF4DC" />
        <path d="M0 84 V54 L26 34 L50 58 L66 46 L84 62 V84Z" fill="#7F9C76" />
      </g>
    );
  if (index === 1)
    return (
      <g>
        <rect x="0" y="0" width="84" height="84" fill="#A9D6E5" />
        <path d="M0 56 C22 46 42 64 84 52 V84 H0Z" fill="#6FA9BE" />
        <path d="M0 68 C26 62 50 74 84 66 V84 H0Z" fill="#F3D7A8" />
        <ellipse cx="26" cy="18" rx="16" ry="5" fill="#FFFFFF" opacity=".8" />
      </g>
    );
  return (
    <g>
      <rect x="0" y="0" width="84" height="84" fill="#F2B5B5" />
      <circle cx="42" cy="42" r="26" fill="#FFF4DC" />
      <path d="M42 30 C36 22 24 26 26 36 C28 46 42 54 42 54 C42 54 56 46 58 36 C60 26 48 22 42 30Z" fill="#F28C45" />
    </g>
  );
}

/* ------------------------------------------------------------ polaroids */
const PHOTOS = [
  { x: 620, y: 398, rot: -5, clipX: 662, clipY: 388 },
  { x: 744, y: 414, rot: 4, clipX: 790, clipY: 404 },
  { x: 870, y: 400, rot: -3, clipX: 916, clipY: 390 },
];

export function Polaroids() {
  const { open } = useUI();
  return (
    <Widget id="polaroids" bare z={2} label="Foto polaroid — klik foto untuk memperbesar" className={s.object}>
      <svg viewBox="584 350 430 186" className={s.fill} aria-hidden>
        <defs>{shadow}</defs>
        <circle cx="592" cy="362" r="5" fill="#5E3A16" />
        <circle cx="1004" cy="362" r="5" fill="#5E3A16" />
        <path d="M592 362 Q798 412 1004 362" fill="none" stroke="#FFFBF1" strokeWidth="2.5" />
        {PHOTOS.map((p, i) => (
          <g key={i} className={s.photo} onClick={() => open({ type: 'polaroid', index: i })}>
            <g filter="url(#o-shadow)" transform={`rotate(${p.rot} ${p.x + 50} ${p.y})`}>
              <rect x={p.x} y={p.y} width="104" height="124" rx="3" fill="#FFFFFF" />
              <g transform={`translate(${p.x + 10} ${p.y + 10})`}>
                <PhotoArt index={i} />
              </g>
            </g>
            <rect x={p.clipX} y={p.clipY} width="12" height="26" rx="3" fill="#C49A6C" transform={`rotate(${p.rot} ${p.clipX + 6} ${p.clipY + 12})`} />
          </g>
        ))}
      </svg>
    </Widget>
  );
}

/* ------------------------------------------------------------ journal */
export function Journal() {
  const { open } = useUI();
  return (
    <Widget id="journal" bare z={2} label="Jurnal — klik untuk menulis" className={s.object} onActivate={() => open({ type: 'journal' })}>
      <svg viewBox="796 830 216 210" className={s.fill} aria-hidden>
        <defs>
          {shadow}
          <linearGradient id="o-kraft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D8B48A" />
            <stop offset="1" stopColor="#B98F63" />
          </linearGradient>
        </defs>
        <g filter="url(#o-shadow)" transform="rotate(-3 900 930)">
          <rect x="806" y="846" width="190" height="180" rx="10" fill="url(#o-kraft)" />
          <rect x="806" y="846" width="20" height="180" rx="6" fill="#9E7449" />
          <rect x="850" y="898" width="114" height="52" rx="8" fill="#FFFBF1" stroke="#F28C45" strokeWidth="3" />
          <text x="907" y="934" textAnchor="middle" className={s.hand} fontSize="32">
            jurnal
          </text>
          <rect x="968" y="846" width="9" height="180" fill="#4A3626" opacity=".85" />
        </g>
      </svg>
    </Widget>
  );
}

/* ------------------------------------------------------------ sticky-note pad */
export function NotePad() {
  const create = useCreateNote();
  const { rectOf } = useLayout();
  const { notify } = useUI();
  return (
    <Widget
      id="notepad"
      bare
      z={2}
      label="Blok sticky note — klik untuk catatan baru"
      className={s.object}
      onActivate={() => {
        const r = rectOf('notepad');
        if (create({ x: r.x - 40, y: r.y - 220 })) notify('Catatan baru ditempel — langsung tulis saja.');
      }}
    >
      <svg viewBox="0 0 150 120" className={s.fill} aria-hidden>
        <defs>{shadow}</defs>
        <g filter="url(#o-shadow)">
          <rect x="22" y="26" width="104" height="80" rx="3" fill="#AFC4A5" transform="rotate(6 74 66)" />
          <rect x="20" y="22" width="104" height="80" rx="3" fill="#F2B5B5" transform="rotate(-4 72 62)" />
          <rect x="22" y="18" width="104" height="82" rx="3" fill="#F7D877" />
          <rect x="22" y="18" width="104" height="10" fill="#EBC85E" />
        </g>
        <text x="74" y="72" textAnchor="middle" className={s.hand} fontSize="22">
          + catatan
        </text>
      </svg>
    </Widget>
  );
}
