import { cx } from '../../lib/cx';
import { dateKey, pad } from '../../lib/time';
import { CYCLE, LIMITS, MODE_LABEL, usePomodoro, type Mode } from '../../state/pomodoro';
import { Modal } from '../Modal/Modal';
import { PlayPauseIcon, ResetIcon, SkipIcon, fmtTime, statusText } from './Pomodoro';
import s from './TimerPanel.module.css';

const RING_R = 108;
const RING_C = 2 * Math.PI * RING_R;
const MODE_COLOR: Record<Mode, string> = { focus: '#F28C45', short: '#8FB48A', long: '#6FA9BE' };

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`);

/** Full timer controls: ring, start/pause/resume/reset/skip, modes, durations, stats and history. */
export function TimerPanel({ onClose }: { onClose: () => void }) {
  const p = usePomodoro();
  const running = p.status === 'running';
  const progress = p.status === 'done' ? 1 : 1 - p.remaining / p.total;
  const color = MODE_COLOR[p.mode];

  const focusAll = p.history.filter((h) => h.mode === 'focus');
  const totalMinutes = focusAll.reduce((a, h) => a + h.minutes, 0);
  const recent = [...p.history].reverse().slice(0, 8);
  const today = dateKey(new Date());

  return (
    <Modal title="Kontrol fokus" onClose={onClose} width={880} tape="pink" accent="var(--orange)">
      <div className={s.layout}>
        {/* ---------------- left: ring + controls ---------------- */}
        <div className={s.left}>
          <div className={s.ringWrap}>
            <svg viewBox="0 0 260 260" className={s.ring} aria-hidden>
              <circle cx="130" cy="130" r={RING_R} fill="none" stroke="#F3E4CC" strokeWidth="18" />
              <circle
                cx="130"
                cy="130"
                r={RING_R}
                fill="none"
                stroke={color}
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C * (1 - progress)}
                transform="rotate(-90 130 130)"
                style={{ transition: 'stroke-dashoffset 300ms linear, stroke 300ms' }}
              />
              {Array.from({ length: 60 }, (_, i) => {
                const a = (i / 60) * Math.PI * 2;
                const r1 = i % 5 === 0 ? 86 : 90;
                return <line key={i} x1={130 + Math.sin(a) * r1} y1={130 - Math.cos(a) * r1} x2={130 + Math.sin(a) * 94} y2={130 - Math.cos(a) * 94} stroke="#E7D3B4" strokeWidth={i % 5 === 0 ? 2 : 1} />;
              })}
            </svg>
            <div className={s.ringText}>
              <span className={s.modeTag} style={{ background: color }}>
                {MODE_LABEL[p.mode]}
              </span>
              <span className={s.digits}>{fmtTime(p.remaining)}</span>
              <span className={s.status}>{statusText(p.mode, p.status, p.nextMode)}</span>
            </div>
          </div>

          <div className={s.cycle}>
            {Array.from({ length: CYCLE }, (_, i) => (
              <i key={i} className={cx(i < p.cycle % CYCLE && s.cycleOn)} />
            ))}
            <span>
              sesi {Math.min(p.cycle % CYCLE + (p.mode === 'focus' && p.status !== 'done' ? 1 : 0), CYCLE) || CYCLE} dari {CYCLE} sebelum istirahat panjang
            </span>
          </div>

          <div className={s.actions}>
            <button type="button" className={cx(s.action, s.primary)} onClick={running ? p.pause : p.start}>
              <PlayPauseIcon running={running} />
              {running ? 'Pause' : p.status === 'paused' ? 'Resume' : p.status === 'done' ? `Mulai ${MODE_LABEL[p.nextMode].toLowerCase()}` : 'Start'}
            </button>
            <button type="button" className={cx(s.action, s.secondary)} onClick={p.reset} disabled={p.status === 'idle'}>
              <ResetIcon />
              Reset
            </button>
            <button type="button" className={cx(s.action, s.tertiary)} onClick={p.skip} title="Lewati ke sesi berikutnya">
              <SkipIcon />
              Skip
            </button>
          </div>

          <div className={s.modes}>
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <button key={m} type="button" className={cx(s.mode, p.mode === m && s.modeOn)} onClick={() => p.switchMode(m)}>
                {MODE_LABEL[m]}
                <small>{p.durations[m]} mnt</small>
              </button>
            ))}
          </div>
        </div>

        {/* ---------------- right: stats, durations, history ---------------- */}
        <div className={s.right}>
          <section className={s.stats}>
            <div>
              <strong>{p.sessionsToday.count}</strong>
              <span>sesi fokus hari ini</span>
            </div>
            <div>
              <strong>{fmtMinutes(p.sessionsToday.minutes)}</strong>
              <span>waktu fokus hari ini</span>
            </div>
            <div>
              <strong>{fmtMinutes(totalMinutes)}</strong>
              <span>total waktu fokus</span>
            </div>
          </section>

          <section className={s.section}>
            <h3 className={s.subhead}>durasi kustom</h3>
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <div key={m} className={s.row}>
                <span className={s.rowLabel}>{MODE_LABEL[m]}</span>
                <div className={s.stepper}>
                  <button type="button" onClick={() => p.setDuration(m, p.durations[m] - (m === 'short' ? 1 : 5))} disabled={p.durations[m] <= LIMITS[m][0]} aria-label={`Kurangi ${MODE_LABEL[m]}`}>
                    −
                  </button>
                  <input
                    type="number"
                    min={LIMITS[m][0]}
                    max={LIMITS[m][1]}
                    value={p.durations[m]}
                    onChange={(e) => e.target.value && p.setDuration(m, Number(e.target.value))}
                    aria-label={`Durasi ${MODE_LABEL[m]} (menit)`}
                  />
                  <span>mnt</span>
                  <button type="button" onClick={() => p.setDuration(m, p.durations[m] + (m === 'short' ? 1 : 5))} disabled={p.durations[m] >= LIMITS[m][1]} aria-label={`Tambah ${MODE_LABEL[m]}`}>
                    +
                  </button>
                </div>
              </div>
            ))}
            <p className={s.note}>Durasi baru berlaku untuk sesi berikutnya (atau saat timer di-reset).</p>
          </section>

          <section className={s.section}>
            <h3 className={s.subhead}>riwayat sesi</h3>
            <ul className={s.history}>
              {recent.map((h) => {
                const st = new Date(h.start);
                return (
                  <li key={h.id}>
                    <i style={{ background: MODE_COLOR[h.mode] }} />
                    <span className={s.hMode}>{MODE_LABEL[h.mode]}</span>
                    <span className={s.hTime}>
                      {dateKey(st) === today ? 'hari ini' : st.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} {pad(st.getHours())}:{pad(st.getMinutes())}
                    </span>
                    <span className={s.hDur}>{h.minutes} mnt</span>
                    <span className={cx(s.hBadge, !h.completed && s.hSkipped)}>{h.completed ? 'selesai' : 'dihentikan'}</span>
                  </li>
                );
              })}
              {!recent.length && <li className={s.hEmpty}>belum ada sesi — mulai satu yuk</li>}
            </ul>
          </section>

          <section className={s.prefs}>
            <label>
              <input type="checkbox" checked={p.prefs.sound} onChange={(e) => p.setPrefs({ sound: e.target.checked })} /> bunyi lonceng saat selesai
            </label>
            <label>
              <input type="checkbox" checked={p.prefs.notify} onChange={(e) => p.setPrefs({ notify: e.target.checked })} /> notifikasi Windows
            </label>
          </section>
        </div>
      </div>
    </Modal>
  );
}
