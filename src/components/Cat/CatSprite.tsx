import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import s from './CatSprite.module.css';

export type Pose = 'sit' | 'look' | 'walk' | 'sleep' | 'stretch' | 'groom' | 'play' | 'eat' | 'happy' | 'sad';
export type Coat = 'oranye' | 'krem' | 'abu' | 'hitam';

type Palette = { base: string; stripe: string; light: string; ear: string; line: string; nose: string };

export const COATS: Record<Coat, Palette & { label: string }> = {
  oranye: { label: 'oranye tabby', base: '#F6B27A', stripe: '#E3894D', light: '#FFF3E0', ear: '#F5B9B4', line: '#8A5530', nose: '#E58F8A' },
  krem: { label: 'krem', base: '#F4DFBC', stripe: '#E2BD8A', light: '#FFF9EF', ear: '#F5B9B4', line: '#8C6C4A', nose: '#E58F8A' },
  abu: { label: 'abu-abu tabby', base: '#C9CBD1', stripe: '#999DA7', light: '#F6F4F0', ear: '#F2B5B5', line: '#5F626B', nose: '#D98E8E' },
  hitam: { label: 'hitam', base: '#544A45', stripe: '#3E3531', light: '#857A72', ear: '#D99A9A', line: '#2C2522', nose: '#D58A8A' },
};

const INK = '#3B2A20';

/**
 * Sticker-style 2D cat. Each pose is a separate set of shapes drawn with the same
 * parts and palette, so the character stays consistent. A thick white outline is
 * drawn behind every silhouette (the "sticker" edge). Motion is pure CSS transform
 * on small groups (see CatSprite.module.css) — no filters, very cheap to animate.
 */
export function CatSprite({ pose, coat = 'oranye', className }: { pose: Pose; coat?: Coat; className?: string }) {
  const c = COATS[coat];
  return (
    <svg viewBox="0 0 160 140" className={cx(s.sprite, s[`p_${pose}`], className)} aria-hidden>
      <ellipse cx="80" cy="134" rx={pose === 'sleep' || pose === 'walk' || pose === 'stretch' ? 58 : 40} ry="5" fill="#6B3A0E" opacity=".18" className={s.shadow} />
      {pose === 'sleep' ? <Sleep c={c} /> : pose === 'walk' ? <Walk c={c} /> : pose === 'stretch' ? <Stretch c={c} /> : <Sit c={c} pose={pose} />}
    </svg>
  );
}

/** Draws children twice: thick white sticker edge first, then the coloured art on top. */
function Sticker({ edge, children }: { edge: ReactNode; children: ReactNode }) {
  return (
    <>
      <g fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round">
        {edge}
      </g>
      {children}
    </>
  );
}

/* ------------------------------------------------------------ sitting family */
function Sit({ c, pose }: { c: Palette; pose: Pose }) {
  const earsDown = pose === 'sad';
  const headTilt = pose === 'look' ? 'rotate(-7 80 70)' : pose === 'groom' ? 'rotate(-12 80 76)' : pose === 'eat' ? 'translate(0 14) rotate(4 80 70)' : '';
  const silhouette = (
    <>
      <path d="M104 126 C132 130 142 106 132 90" fill="none" strokeWidth="21" />
      <path d="M50 132 C44 102 56 78 80 76 C104 78 116 102 110 132 Z" />
      <g transform={headTilt}>
        <path d={earsDown ? 'M46 56 L40 34 L64 44 Z M114 56 L120 34 L96 44 Z' : 'M50 50 L54 22 L72 38 Z M110 50 L106 22 L88 38 Z'} />
        <ellipse cx="80" cy="56" rx="35" ry="29" />
      </g>
    </>
  );

  return (
    <Sticker edge={silhouette}>
      {/* tail */}
      <g className={s.tail} style={{ transformOrigin: '104px 126px' }}>
        <path d="M104 126 C132 130 142 106 132 90" fill="none" stroke={c.base} strokeWidth="12" strokeLinecap="round" />
        <path d="M134 96 C136 92 135 89 132 86" fill="none" stroke={c.stripe} strokeWidth="12" strokeLinecap="round" />
      </g>

      {/* body */}
      <g className={s.body} style={{ transformOrigin: '80px 132px' }}>
        <path d="M50 132 C44 102 56 78 80 76 C104 78 116 102 110 132 Z" fill={c.base} stroke={c.line} strokeWidth="2" />
        <ellipse cx="80" cy="112" rx="16" ry="19" fill={c.light} />
        <g stroke={c.stripe} strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d="M55 98 Q62 100 64 94" />
          <path d="M53 111 Q61 113 63 106" />
          <path d="M105 98 Q98 100 96 94" />
          <path d="M107 111 Q99 113 97 106" />
        </g>
        {/* paws */}
        {pose === 'play' ? (
          <>
            <ellipse cx="68" cy="130" rx="9" ry="5" fill={c.light} stroke={c.line} strokeWidth="1.6" />
            <g className={s.swipe} style={{ transformOrigin: '96px 112px' }}>
              <ellipse cx="108" cy="98" rx="8" ry="6" fill={c.light} stroke={c.line} strokeWidth="1.6" />
            </g>
          </>
        ) : pose === 'groom' ? (
          <>
            <ellipse cx="90" cy="130" rx="9" ry="5" fill={c.light} stroke={c.line} strokeWidth="1.6" />
            <g className={s.lick} style={{ transformOrigin: '72px 104px' }}>
              <path d="M70 110 C64 98 62 88 66 80" fill="none" stroke={c.base} strokeWidth="11" strokeLinecap="round" />
              <ellipse cx="66" cy="78" rx="7" ry="6" fill={c.light} stroke={c.line} strokeWidth="1.6" />
            </g>
          </>
        ) : (
          <>
            <ellipse cx="69" cy="130" rx="9" ry="5" fill={c.light} stroke={c.line} strokeWidth="1.6" />
            <ellipse cx="91" cy="130" rx="9" ry="5" fill={c.light} stroke={c.line} strokeWidth="1.6" />
          </>
        )}
      </g>

      {/* head */}
      <g className={cx(s.head, pose === 'eat' && s.eatHead)} style={{ transformOrigin: '80px 80px' }}>
        <g transform={headTilt}>
          <path d={earsDown ? 'M46 56 L40 34 L64 44 Z' : 'M50 50 L54 22 L72 38 Z'} fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
          <path d={earsDown ? 'M114 56 L120 34 L96 44 Z' : 'M110 50 L106 22 L88 38 Z'} fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
          <path d={earsDown ? 'M48 50 L45 38 L58 44 Z M112 50 L115 38 L102 44 Z' : 'M55 44 L57 30 L67 39 Z M105 44 L103 30 L93 39 Z'} fill={c.ear} />
          <ellipse cx="80" cy="56" rx="35" ry="29" fill={c.base} stroke={c.line} strokeWidth="2" />
          <g stroke={c.stripe} strokeWidth="3" strokeLinecap="round">
            <path d="M73 30 L75 40" />
            <path d="M80 28 V40" />
            <path d="M87 30 L85 40" />
            <path d="M47 54 H54" />
            <path d="M113 54 H106" />
          </g>
          <ellipse cx="80" cy="67" rx="15" ry="10" fill={c.light} />
          <circle cx="57" cy="65" r="5.5" fill={c.ear} opacity=".75" />
          <circle cx="103" cy="65" r="5.5" fill={c.ear} opacity=".75" />
          <Face pose={pose} c={c} />
          <g stroke={c.line} strokeWidth="1.2" opacity=".45" strokeLinecap="round">
            <path d="M64 66 L48 63 M64 69 L49 71" />
            <path d="M96 66 L112 63 M96 69 L111 71" />
          </g>
        </g>
      </g>

      {/* props that belong to the pose */}
      {pose === 'eat' && (
        <g>
          <path d="M54 124 H106 L100 136 H60 Z" fill="#A9D6E5" stroke="#4A7F92" strokeWidth="1.6" />
          <ellipse cx="80" cy="124" rx="26" ry="5" fill="#C98A5A" />
          <circle cx="72" cy="122" r="3" fill="#B07448" />
          <circle cx="86" cy="121" r="3" fill="#B07448" />
        </g>
      )}
    </Sticker>
  );
}

function Face({ pose, c }: { pose: Pose; c: Palette }) {
  const eyes =
    pose === 'happy' || pose === 'groom' || pose === 'eat' ? (
      <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round">
        <path d="M62 57 Q68 50 74 57" />
        <path d="M86 57 Q92 50 98 57" />
      </g>
    ) : pose === 'sad' ? (
      <g>
        <circle cx="68" cy="57" r="3.8" fill={INK} />
        <circle cx="92" cy="57" r="3.8" fill={INK} />
        <circle cx="69.3" cy="55.6" r="1.3" fill="#FFFFFF" />
        <circle cx="93.3" cy="55.6" r="1.3" fill="#FFFFFF" />
        <g stroke={INK} strokeWidth="2" strokeLinecap="round">
          <path d="M61 49 L71 46" />
          <path d="M99 49 L89 46" />
        </g>
      </g>
    ) : (
      <g className={s.eyes} style={{ transformOrigin: '80px 56px' }}>
        <ellipse cx="68" cy="56" rx={pose === 'look' ? 6 : 4.6} ry={pose === 'look' ? 7 : 5.2} fill={INK} />
        <ellipse cx="92" cy="56" rx={pose === 'look' ? 6 : 4.6} ry={pose === 'look' ? 7 : 5.2} fill={INK} />
        <circle cx="70" cy="53.5" r={pose === 'look' ? 2.2 : 1.6} fill="#FFFFFF" />
        <circle cx="94" cy="53.5" r={pose === 'look' ? 2.2 : 1.6} fill="#FFFFFF" />
        {pose === 'look' && (
          <>
            <circle cx="66" cy="59" r="1" fill="#FFFFFF" />
            <circle cx="90" cy="59" r="1" fill="#FFFFFF" />
          </>
        )}
      </g>
    );

  const mouth =
    pose === 'happy' || pose === 'play' ? (
      <path d="M74 68 Q80 77 86 68 Z" fill="#E48585" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    ) : pose === 'sad' ? (
      <path d="M75 72 Q80 68 85 72" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    ) : pose === 'groom' ? (
      <path d="M78 68 Q80 74 82 68 Z" fill="#E48585" />
    ) : (
      <path d="M80 66.5 Q77 70 74 68 M80 66.5 Q83 70 86 68" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    );

  return (
    <>
      {eyes}
      <path d="M76.5 62.5 L83.5 62.5 L80 66.5 Z" fill={c.nose} strokeLinejoin="round" />
      {mouth}
      {pose === 'sad' && <path d="M99 62 C99 65 101 67 101 67 C101 67 103 65 103 62 C103 60 101 58 101 58 C101 58 99 60 99 62Z" fill="#A9D6E5" />}
    </>
  );
}

/* ------------------------------------------------------------ sleeping (curled loaf) */
function Sleep({ c }: { c: Palette }) {
  const silhouette = (
    <>
      <ellipse cx="88" cy="112" rx="50" ry="23" />
      <path d="M132 118 C138 136 92 140 60 133" fill="none" strokeWidth="20" />
      <ellipse cx="50" cy="108" rx="27" ry="22" />
      <path d="M30 98 L31 79 L45 91 Z M56 90 L64 75 L69 93 Z" />
    </>
  );
  return (
    <Sticker edge={silhouette}>
      <g className={s.breathe} style={{ transformOrigin: '88px 134px' }}>
        <ellipse cx="88" cy="112" rx="50" ry="23" fill={c.base} stroke={c.line} strokeWidth="2" />
        <g stroke={c.stripe} strokeWidth="3.4" strokeLinecap="round" fill="none">
          <path d="M84 92 Q88 100 84 108" />
          <path d="M100 92 Q104 101 100 110" />
          <path d="M116 97 Q119 104 115 112" />
        </g>
        <path d="M132 118 C138 136 92 140 60 133" fill="none" stroke={c.base} strokeWidth="11" strokeLinecap="round" />
        <path d="M68 134 C64 134 61 133 60 133" fill="none" stroke={c.stripe} strokeWidth="11" strokeLinecap="round" />
      </g>
      <path d="M30 98 L31 79 L45 91 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
      <path d="M56 90 L64 75 L69 93 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
      <path d="M34 93 L34 85 L41 91 Z M60 89 L63 82 L65 91 Z" fill={c.ear} />
      <ellipse cx="50" cy="108" rx="27" ry="22" fill={c.base} stroke={c.line} strokeWidth="2" />
      <g stroke={c.stripe} strokeWidth="2.8" strokeLinecap="round">
        <path d="M46 88 L47 96" />
        <path d="M53 87 L53 95" />
      </g>
      <ellipse cx="50" cy="117" rx="12" ry="8" fill={c.light} />
      <circle cx="33" cy="113" r="4.5" fill={c.ear} opacity=".7" />
      <circle cx="67" cy="113" r="4.5" fill={c.ear} opacity=".7" />
      <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
        <path d="M37 108 Q42 112 47 108" />
        <path d="M53 108 Q58 112 63 108" />
      </g>
      <path d="M47.5 114 L52.5 114 L50 117 Z" fill={c.nose} />
      <ellipse cx="72" cy="128" rx="9" ry="5" fill={c.light} stroke={c.line} strokeWidth="1.6" />
    </Sticker>
  );
}

/* ------------------------------------------------------------ walking (side view, faces right) */
function Walk({ c }: { c: Palette }) {
  const silhouette = (
    <>
      <ellipse cx="78" cy="94" rx="42" ry="21" />
      <path d="M40 88 C24 78 22 58 34 46" fill="none" strokeWidth="19" />
      <path d="M54 104 V128 M66 104 V128 M96 104 V128 M108 104 V128" strokeWidth="18" />
      <ellipse cx="120" cy="72" rx="25" ry="22" />
      <path d="M102 62 L104 40 L117 55 Z M122 54 L132 36 L138 60 Z" />
    </>
  );
  const leg = (x: number, cls: string) => (
    <g className={cls} style={{ transformOrigin: `${x}px 104px` }}>
      <path d={`M${x} 104 V126`} stroke={c.base} strokeWidth="9" strokeLinecap="round" />
      <ellipse cx={x + 1} cy="128" rx="6" ry="4" fill={c.light} stroke={c.line} strokeWidth="1.4" />
    </g>
  );
  return (
    <Sticker edge={silhouette}>
      <g className={s.walkTail} style={{ transformOrigin: '40px 88px' }}>
        <path d="M40 88 C24 78 22 58 34 46" fill="none" stroke={c.base} strokeWidth="10" strokeLinecap="round" />
        <path d="M32 52 C33 49 34 47 35 45" fill="none" stroke={c.stripe} strokeWidth="10" strokeLinecap="round" />
      </g>
      {leg(66, s.legB)}
      {leg(108, s.legA)}
      <g className={s.bob}>
        <ellipse cx="78" cy="94" rx="42" ry="21" fill={c.base} stroke={c.line} strokeWidth="2" />
        <path d="M56 104 Q78 112 100 104" fill="none" stroke={c.light} strokeWidth="7" strokeLinecap="round" />
        <g stroke={c.stripe} strokeWidth="3.4" strokeLinecap="round" fill="none">
          <path d="M60 75 Q64 83 60 90" />
          <path d="M74 73 Q78 82 74 90" />
          <path d="M88 74 Q91 82 88 89" />
        </g>
        <path d="M102 62 L104 40 L117 55 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
        <path d="M122 54 L132 36 L138 60 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
        <path d="M126 52 L131 43 L134 57 Z" fill={c.ear} />
        <ellipse cx="120" cy="72" rx="25" ry="22" fill={c.base} stroke={c.line} strokeWidth="2" />
        <g stroke={c.stripe} strokeWidth="2.8" strokeLinecap="round">
          <path d="M112 52 L114 60" />
          <path d="M119 51 L120 59" />
        </g>
        <ellipse cx="134" cy="80" rx="11" ry="8" fill={c.light} />
        <ellipse cx="126" cy="70" rx="4" ry="4.8" fill={INK} />
        <circle cx="127.5" cy="68" r="1.4" fill="#FFFFFF" />
        <circle cx="116" cy="80" r="4.5" fill={c.ear} opacity=".7" />
        <path d="M140 75 L145 76 L141.5 79.5 Z" fill={c.nose} />
        <path d="M141 80 Q139 84 135 83" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      </g>
      {leg(54, s.legA)}
      {leg(96, s.legB)}
    </Sticker>
  );
}

/* ------------------------------------------------------------ stretching (side view, faces right) */
function Stretch({ c }: { c: Palette }) {
  const silhouette = (
    <>
      <ellipse cx="80" cy="100" rx="44" ry="17" transform="rotate(14 80 100)" />
      <path d="M42 90 C32 70 38 52 52 46" fill="none" strokeWidth="19" />
      <path d="M50 100 V128 M60 102 V128 M112 116 L142 128 M106 118 L136 130" strokeWidth="18" />
      <ellipse cx="128" cy="112" rx="21" ry="18" />
      <path d="M112 104 L110 84 L124 96 Z M130 96 L140 80 L144 102 Z" />
    </>
  );
  return (
    <Sticker edge={silhouette}>
      <g className={s.stretchAll} style={{ transformOrigin: '60px 128px' }}>
        <path d="M42 90 C32 70 38 52 52 46" fill="none" stroke={c.base} strokeWidth="10" strokeLinecap="round" />
        <path d="M50 100 V126 M60 102 V126" stroke={c.base} strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="51" cy="128" rx="6" ry="4" fill={c.light} stroke={c.line} strokeWidth="1.4" />
        <ellipse cx="61" cy="128" rx="6" ry="4" fill={c.light} stroke={c.line} strokeWidth="1.4" />
        <ellipse cx="80" cy="100" rx="44" ry="17" transform="rotate(14 80 100)" fill={c.base} stroke={c.line} strokeWidth="2" />
        <g stroke={c.stripe} strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d="M62 84 Q66 91 62 97" />
          <path d="M76 88 Q80 96 76 102" />
          <path d="M90 93 Q93 100 89 106" />
        </g>
        <path d="M112 116 L140 127 M106 118 L134 129" stroke={c.base} strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="141" cy="128" rx="6" ry="4" fill={c.light} stroke={c.line} strokeWidth="1.4" />
        <path d="M112 104 L110 84 L124 96 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
        <path d="M130 96 L140 80 L144 102 Z" fill={c.base} stroke={c.line} strokeWidth="2" strokeLinejoin="round" />
        <path d="M133 95 L139 86 L141 99 Z" fill={c.ear} />
        <ellipse cx="128" cy="112" rx="21" ry="18" fill={c.base} stroke={c.line} strokeWidth="2" />
        <ellipse cx="138" cy="118" rx="10" ry="7" fill={c.light} />
        <path d="M118 110 Q122 106 126 110 M130 108 Q134 104 138 108" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="139" cy="121" rx="3.5" ry="4" fill="#E48585" stroke={INK} strokeWidth="1.2" />
        <circle cx="117" cy="118" r="4" fill={c.ear} opacity=".7" />
      </g>
    </Sticker>
  );
}
