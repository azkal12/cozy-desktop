import { motion } from 'framer-motion';
import { cx } from '../../lib/cx';
import { pad } from '../../lib/time';
import { MODE_LABEL, usePomodoro, type Mode } from '../../state/pomodoro';
import { useUI } from '../../state/ui';
import { Widget } from '../Widget/Widget';
import s from './Pomodoro.module.css';

export const fmtTime = (ms: number) => {
  const secs = Math.ceil(ms / 1000);
  return `${pad(Math.floor(secs / 60))}:${pad(secs % 60)}`;
};

export function statusText(mode: Mode, status: string, next?: Mode) {
  if (status === 'running') return mode === 'focus' ? 'sedang fokus…' : 'sedang istirahat…';
  if (status === 'paused') return 'dijeda';
  if (status === 'done') return mode === 'focus' ? `selesai! lanjut ${next === 'long' ? 'istirahat panjang' : 'istirahat'}?` : 'istirahat selesai — fokus lagi?';
  return mode === 'focus' ? 'siap fokus?' : mode === 'short' ? 'istirahat sebentar' : 'istirahat panjang';
}

export function PlayPauseIcon({ running }: { running: boolean }) {
  return running ? (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="currentColor" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M8 5.5 L19 12 L8 18.5Z" fill="currentColor" />
    </svg>
  );
}

export function SkipIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 6 L13 12 L5 18Z" fill="currentColor" />
      <path d="M12 6 L20 12 L12 18Z" fill="currentColor" />
    </svg>
  );
}

export function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 12 A7 7 0 1 0 8 6.3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M8.5 2.5 L8 6.6 L12 7.2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Pomodoro() {
  const p = usePomodoro();
  const { open } = useUI();
  const running = p.status === 'running';
  const progress = 1 - p.remaining / p.total;

  return (
    <Widget id="pomodoro" rotate={1.2} z={3} className={s.radio} label="Pomodoro timer — klik layar untuk kontrol">
      <svg className={s.handle} viewBox="0 0 200 50" aria-hidden>
        <path d="M30 50 V28 Q30 8 52 8 H148 Q170 8 170 28 V50" fill="none" stroke="#4A3626" strokeWidth="11" strokeLinecap="round" />
      </svg>

      <div className={s.tag}>fokus fiu</div>

      <div className={s.modes} role="tablist" aria-label="Mode timer">
        {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={p.mode === m} className={cx(s.mode, p.mode === m && s.modeOn)} onClick={() => p.switchMode(m)}>
            {p.mode === m && <motion.span layoutId="pomo-mode" className={s.modePill} transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className={s.modeLabel}>{MODE_LABEL[m]}</span>
          </button>
        ))}
      </div>

      <button type="button" className={cx(s.screen, p.status === 'done' && s.screenDone)} onClick={() => open({ type: 'timer' })} title="Klik untuk membuka kontrol timer">
        <span className={s.digits} aria-live="polite">
          {fmtTime(p.remaining)}
        </span>
        <span className={s.status}>{statusText(p.mode, p.status, p.nextMode)}</span>
        <span className={s.cycle} title={`${p.cycle % 4} dari 4 sesi fokus sebelum istirahat panjang`}>
          {Array.from({ length: 4 }, (_, i) => (
            <i key={i} className={cx(i < p.cycle % 4 || (p.cycle > 0 && p.cycle % 4 === 0 && p.status === 'done' && p.mode === 'focus') ? s.cycleOn : undefined)} />
          ))}
        </span>
        <span className={s.bar}>
          <span className={s.barFill} style={{ width: `${progress * 100}%` }} />
        </span>
        <span className={s.openHint}>kontrol ›</span>
      </button>

      <div className={s.bottom}>
        <div className={s.speaker} aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
        <div className={s.controls}>
          <motion.button
            type="button"
            className={cx(s.btn, s.primary)}
            onClick={running ? p.pause : p.start}
            whileTap={{ scale: 0.9 }}
            aria-label={running ? 'Jeda' : 'Mulai'}
          >
            <PlayPauseIcon running={running} />
            <span>{running ? 'Pause' : p.status === 'paused' ? 'Resume' : p.status === 'done' ? 'Next' : 'Start'}</span>
          </motion.button>
          <motion.button type="button" className={cx(s.btn, s.secondary)} onClick={p.reset} whileTap={{ scale: 0.9 }} aria-label="Reset" disabled={p.status === 'idle'}>
            <ResetIcon />
            <span>Reset</span>
          </motion.button>
          <motion.button type="button" className={cx(s.btn, s.small)} onClick={p.skip} whileTap={{ scale: 0.9 }} aria-label="Lewati sesi" title="Lewati ke sesi berikutnya">
            <SkipIcon />
            <span>Skip</span>
          </motion.button>
        </div>
      </div>

      <span className={cx(s.foot, s.footL)} />
      <span className={cx(s.foot, s.footR)} />
    </Widget>
  );
}
