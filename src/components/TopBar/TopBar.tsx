import { useState } from 'react';
import { usePersistentState } from '../../lib/storage';
import { dateKey, dayPart, useNow, type DayPart } from '../../lib/time';
import { cx } from '../../lib/cx';
import { useUI } from '../../state/ui';
import { usePrefs } from '../../state/prefs';
import { clockParts, formatDate } from '../../lib/format';
import { Widget } from '../Widget/Widget';
import { WashiTape } from '../ornaments/Ornaments';
import s from './TopBar.module.css';

export const TAGLINE: Record<DayPart, string> = {
  pagi: 'semoga harimu hangat & pelan-pelan saja',
  siang: 'jangan lupa makan siang & tarik napas',
  sore: 'sedikit lagi, kamu sudah melakukan banyak hal',
  malam: 'waktunya melambat & beristirahat',
};

export function PartIcon({ part, size = 46 }: { part: DayPart; size?: number }) {
  if (part === 'malam') {
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} className={s.partIcon} aria-hidden>
        <path d="M26 6 A15 15 0 1 0 34 28 A12 12 0 1 1 26 6Z" fill="#F2C94C" />
        <circle cx="31" cy="10" r="1.6" fill="#F28C45" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={s.partIcon} aria-hidden>
      <g stroke="#F28C45" strokeWidth="2.6" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return <line key={i} x1={20 + Math.cos(a) * 13} y1={20 + Math.sin(a) * 13} x2={20 + Math.cos(a) * 17} y2={20 + Math.sin(a) * 17} />;
        })}
      </g>
      <circle cx="20" cy="20" r="9" fill={part === 'sore' ? '#F28C45' : '#F2C94C'} />
    </svg>
  );
}

export function useUserName() {
  return usePersistentState('cozy.name', 'teman');
}

export function Greeting() {
  const now = useNow('minute');
  const [name, setName] = useUserName();
  const [editing, setEditing] = useState(false);
  const part = dayPart(now.getHours());

  const commit = (value: string) => {
    setName(value.trim() || 'teman');
    setEditing(false);
  };

  return (
    <Widget id="greeting" rotate={-1.4} z={6} label="Sapaan" className={s.greeting} onActivate={() => setEditing(true)}>
      <WashiTape color="pink" width={84} style={{ top: -13, left: 24, transform: 'rotate(-6deg)' }} />
      <PartIcon part={part} />
      <div className={s.texts}>
        <h1 className={s.hello}>
          Selamat {part},{' '}
          {editing ? (
            <input
              className={s.nameInput}
              autoFocus
              defaultValue={name}
              maxLength={18}
              aria-label="Nama kamu"
              onBlur={(e) => commit(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit(e.currentTarget.value);
                if (e.key === 'Escape') setEditing(false);
              }}
            />
          ) : (
            <button type="button" className={s.name} onClick={() => setEditing(true)} title="Klik untuk mengganti nama">
              {name}
            </button>
          )}
          !
        </h1>
        <p className={s.tagline}>{TAGLINE[part]}</p>
      </div>
    </Widget>
  );
}

export function DatePill() {
  const now = useNow('minute');
  const [prefs] = usePrefs();
  const { open } = useUI();
  return (
    <Widget id="date" z={6} label="Tanggal hari ini — klik untuk planner hari ini" className={s.datePill} onActivate={() => open({ type: 'planner', date: dateKey(now) })}>
      <svg viewBox="0 0 24 24" className={s.pillIcon} aria-hidden>
        <rect x="3.5" y="5" width="17" height="15" rx="3.5" fill="none" stroke="#F28C45" strokeWidth="2.2" />
        <path d="M3.5 9.5 H20.5 M8 3 V7 M16 3 V7" stroke="#F28C45" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span>{formatDate(now, prefs.dateFormat)}</span>
    </Widget>
  );
}

export function ClockPill() {
  const now = useNow('minute');
  const { open } = useUI();
  const [prefs] = usePrefs();
  const c = clockParts(now.getHours(), now.getMinutes(), prefs.timeFormat);
  return (
    <Widget id="clock" z={6} label="Jam — klik untuk ringkasan hari ini" className={cx(s.timePill, c.suffix && s.timePill12)} onActivate={() => open({ type: 'overview' })}>
      <span title="Klik untuk ringkasan hari ini">
        {c.h}
        <span className={s.colon}>:</span>
        {c.m}
        {c.suffix && <small className={s.ampm}>{c.suffix}</small>}
      </span>
    </Widget>
  );
}
