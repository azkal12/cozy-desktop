import { useState } from 'react';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { usePersistentState } from '../../lib/storage';
import { DAYS, MONTHS, dateKey, dayPart, pad, useNow } from '../../lib/time';
import { useCat } from '../../state/cat';
import { isDone, isScheduled, rateOver, useHabitLog, useHabits } from '../../state/habits';
import { usePomodoro } from '../../state/pomodoro';
import { useUI } from '../../state/ui';
import { eventsOn, useEvents } from '../../state/events';
import { deadlineLabel, isCompletedOn, sortTasks, useTasks } from '../../state/tasks';
import { Modal } from '../Modal/Modal';
import { PhotoArt } from '../Objects/Objects';
import { QUOTES, useQuoteIndex } from '../QuoteCard/QuoteCard';
import { PartIcon, TAGLINE, useUserName } from '../TopBar/TopBar';
import { SCENES, useScene } from '../../state/scene';
import { usePrefs } from '../../state/prefs';
import { formatDate, formatHM, formatTime } from '../../lib/format';
import s from './Panels.module.css';

/* ------------------------------------------------------------ daily overview (clock) */
export function OverviewPanel({ onClose }: { onClose: () => void }) {
  const now = useNow('minute');
  const [prefs] = usePrefs();
  const [name] = useUserName();
  const [tasks] = useTasks();
  const [events] = useEvents();
  const [scene] = useScene();
  const [quoteIdx] = useQuoteIndex();
  const pomo = usePomodoro();
  const cat = useCat();
  const { open } = useUI();
  const part = dayPart(now.getHours());
  const todayKey = dateKey(now);
  const nowHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const completedToday = tasks.filter((t) => isCompletedOn(t, todayKey));
  const remaining = sortTasks(tasks.filter((t) => !t.done), 'smart');
  const doneAll = tasks.filter((t) => t.done).length;
  const in3 = dateKey(new Date(now.getTime() + 3 * 86_400_000));
  const [habits] = useHabits();
  const [habitLog] = useHabitLog();
  const todaysHabits = habits.filter((h) => isScheduled(h, todayKey));
  const habitRate = rateOver(habits, habitLog, [todayKey], todayKey);

  // upcoming: rest of today's schedule, then deadlines and events of the next 3 days
  type Up = { key: string; when: string; text: string; kind: 'event' | 'deadline' };
  const upcoming: Up[] = [
    ...eventsOn(events, todayKey)
      .filter((e) => !e.start || (e.end ?? e.start) >= nowHM)
      .map((e) => ({ key: e.id, when: e.start ? `hari ini ${formatHM(e.start, prefs.timeFormat)}` : 'hari ini', text: e.title, kind: 'event' as const })),
    ...remaining
      .filter((t) => t.deadline && t.deadline <= in3)
      .map((t) => ({ key: t.id, when: `tenggat ${deadlineLabel(t)}`, text: t.title, kind: 'deadline' as const })),
    ...events
      .filter((e) => e.date > todayKey && e.date <= in3)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''))
      .map((e) => {
        const d = new Date(e.date + 'T00:00:00');
        return { key: e.id, when: `${DAYS[d.getDay()]}${e.start ? ' ' + formatHM(e.start, prefs.timeFormat) : ''}`, text: e.title, kind: 'event' as const };
      }),
  ].slice(0, 6);

  return (
    <Modal title="Ringkasan hari ini" onClose={onClose} width={780} tape="sage" accent="var(--sage-deep)">
      <div className={s.hero}>
        <PartIcon part={part} size={64} />
        <div>
          <div className={s.bigTime}>{formatTime(now, prefs.timeFormat)}</div>
          <div className={s.heroDate}>{formatDate(now, prefs.dateFormat, true)}</div>
        </div>
        <p className={s.heroHello}>
          Selamat {part}, {name}!<br />
          <span>{TAGLINE[part]}</span>
        </p>
      </div>

      <div className={s.cards}>
        <section className={cx(s.stat, s.pink)}>
          <h3>tugas selesai hari ini</h3>
          <strong>{completedToday.length}</strong>
          <div className={s.miniTrack}>
            <i style={{ width: `${tasks.length ? (doneAll / tasks.length) * 100 : 0}%` }} />
          </div>
          <ul>
            <li>{remaining.length} tugas tersisa</li>
            {remaining.slice(0, 2).map((t) => (
              <li key={t.id} className={s.muted}>
                {t.title}
              </li>
            ))}
          </ul>
          <button type="button" className={s.link} onClick={() => open({ type: 'tasks' })}>
            buka tugas ›
          </button>
        </section>
        <section className={cx(s.stat, s.orange)}>
          <h3>sesi fokus</h3>
          <strong>{pomo.sessionsToday.count}</strong>
          <ul>
            <li>
              {pomo.sessionsToday.minutes >= 60 ? `${Math.floor(pomo.sessionsToday.minutes / 60)} j ${pomo.sessionsToday.minutes % 60} m` : `${pomo.sessionsToday.minutes} menit`} fokus hari ini
            </li>
            <li className={s.muted}>timer: {pomo.status === 'running' ? 'sedang berjalan' : pomo.status === 'paused' ? 'dijeda' : 'siap'}</li>
          </ul>
          <button type="button" className={s.link} onClick={() => open({ type: 'timer' })}>
            buka timer ›
          </button>
        </section>
        <section className={cx(s.stat, s.sage)}>
          <h3>kebiasaan</h3>
          <strong>
            {habitRate.done}/{habitRate.scheduled}
          </strong>
          <ul>
            {todaysHabits.slice(0, 3).map((h) => (
              <li key={h.id} className={isDone(habitLog, h, todayKey) ? undefined : s.muted}>
                {isDone(habitLog, h, todayKey) ? '✓ ' : ''}
                {h.name}
              </li>
            ))}
            {!habits.length && <li className={s.muted}>belum ada kebiasaan</li>}
            {habits.length > 0 && !todaysHabits.length && <li className={s.muted}>hari bebas</li>}
          </ul>
          <button type="button" className={s.link} onClick={() => open({ type: 'habits' })}>
            buka kebiasaan ›
          </button>
        </section>
      </div>

      <section className={s.upcoming}>
        <h3>yang akan datang</h3>
        <ul>
          {upcoming.map((u) => (
            <li key={u.key}>
              <i className={u.kind === 'event' ? s.upEvent : s.upDeadline} />
              <span className={s.upWhen}>{u.when}</span>
              <span className={s.upText}>{u.text}</span>
            </li>
          ))}
          {!upcoming.length && <li className={s.muted}>tidak ada kegiatan atau tenggat dalam 3 hari ke depan</li>}
        </ul>
        <button type="button" className={s.link} onClick={() => open({ type: 'planner', date: todayKey })}>
          buka planner hari ini ›
        </button>
      </section>

      <div className={s.footRow}>
        <span>
          suasana: <b>{SCENES.find((x) => x.key === scene)?.label}</b>
          <br />
          {cat.profile.name}: <b>{cat.mood}</b>
        </span>
        <span className={s.quote}>“{QUOTES[quoteIdx % QUOTES.length]}”</span>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ journal */
export function JournalPanel({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = usePersistentState<Record<string, string>>('cozy.journal', {});
  const now = new Date();
  const key = dateKey(now);
  const [day, setDay] = useState(key);
  const past = Object.keys(entries)
    .filter((k) => k !== key && entries[k].trim())
    .sort()
    .reverse()
    .slice(0, 6);
  const d = new Date(day + 'T00:00:00');

  return (
    <Modal title="Jurnal" onClose={onClose} width={640} tape="yellow" accent="#B98F63">
      <p className={s.journalDate}>
        {DAYS[d.getDay()]}, {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}
        {day !== key && (
          <button type="button" className={s.link} onClick={() => setDay(key)}>
            kembali ke hari ini
          </button>
        )}
      </p>
      <textarea
        className={s.journalText}
        autoFocus
        value={entries[day] ?? ''}
        placeholder="bagaimana harimu? tulis apa saja…"
        onChange={(e) => setEntries((all) => ({ ...all, [day]: e.target.value }))}
      />
      <p className={s.savedHint}>tersimpan otomatis</p>
      {past.length > 0 && (
        <section className={s.past}>
          <h3>catatan sebelumnya</h3>
          {past.map((k) => {
            const pd = new Date(k + 'T00:00:00');
            return (
              <button key={k} type="button" className={cx(s.pastItem, k === day && s.pastOn)} onClick={() => setDay(k)}>
                <b>
                  {pd.getDate()} {MONTHS[pd.getMonth()]}
                </b>
                <span>{entries[k].slice(0, 60)}</span>
              </button>
            );
          })}
        </section>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------ polaroid */
const DEFAULT_CAPTIONS = ['jalan-jalan ke bukit', 'liburan ke pantai', 'hari yang manis'];

export function PolaroidPanel({ index, onClose }: { index: number; onClose: () => void }) {
  const [captions, setCaptions] = usePersistentState<string[]>('cozy.polaroid.captions', DEFAULT_CAPTIONS);
  const { open } = useUI();
  const go = (delta: number) => open({ type: 'polaroid', index: (index + delta + 3) % 3 });

  return (
    <Modal title="Kenangan" onClose={onClose} width={520} tape="pink" accent="var(--pink)">
      <div className={s.polaroidStage}>
        <button type="button" className={s.navBtn} onClick={() => go(-1)} aria-label="Foto sebelumnya">
          ‹
        </button>
        <div className={s.polaroidBig}>
          <svg viewBox="0 0 84 84" className={s.photoBig} aria-hidden>
            <PhotoArt index={index} />
          </svg>
          <input
            className={s.caption}
            value={captions[index] ?? ''}
            maxLength={36}
            aria-label="Keterangan foto"
            placeholder="tulis keterangan…"
            onChange={(e) => setCaptions((c) => c.map((x, i) => (i === index ? e.target.value : x)))}
          />
        </div>
        <button type="button" className={s.navBtn} onClick={() => go(1)} aria-label="Foto berikutnya">
          ›
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ layout actions (sidebar + settings) */
export function LayoutActions({ onDone }: { onDone?: () => void }) {
  const layout = useLayout();
  const { notify } = useUI();
  const savedAt = layout.saved ? new Date(layout.saved.at) : null;

  const run = (fn: () => void, msg: string) => {
    fn();
    notify(msg);
    onDone?.();
  };

  return (
    <div className={s.actions}>
      <button type="button" className={s.action} onClick={() => run(layout.save, 'Susunan disimpan.')}>
        <b>Simpan susunan</b>
        <span>{savedAt ? `terakhir ${pad(savedAt.getHours())}:${pad(savedAt.getMinutes())}, ${savedAt.getDate()} ${MONTHS[savedAt.getMonth()]}` : 'belum pernah disimpan'}</span>
      </button>
      <button type="button" className={s.action} onClick={() => run(layout.restoreSaved, 'Susunan tersimpan dipulihkan.')} disabled={!layout.saved}>
        <b>Pulihkan tersimpan</b>
        <span>kembali ke susunan yang kamu simpan</span>
      </button>
      <button type="button" className={s.action} onClick={() => run(layout.undo, 'Perubahan terakhir dibatalkan.')} disabled={!layout.canUndo}>
        <b>Urungkan</b>
        <span>kembalikan posisi sebelum perubahan terakhir</span>
      </button>
      <button type="button" className={cx(s.action, s.danger)} onClick={() => run(layout.reset, 'Susunan kembali ke default.')}>
        <b>Reset ke default</b>
        <span>semua widget kembali ke tempat awal</span>
      </button>
    </div>
  );
}
