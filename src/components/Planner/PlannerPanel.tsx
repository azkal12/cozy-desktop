import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { cx } from '../../lib/cx';
import { usePersistentState } from '../../lib/storage';
import { DAYS, MONTHS, dateKey, pad, useNow } from '../../lib/time';
import { eventsOn, newEvent, useEvents, type CalEvent } from '../../state/events';
import { sortTasks, toggleTask, useTasks } from '../../state/tasks';
import { useUI } from '../../state/ui';
import { Modal } from '../Modal/Modal';
import { CategoryChip, DeadlineTag, PriorityDot, TaskCheck } from '../Tasks/TaskBits';
import s from './PlannerPanel.module.css';

const shiftDay = (key: string, delta: number) => {
  const d = new Date(key + 'T00:00:00');
  d.setDate(d.getDate() + delta);
  return dateKey(d);
};

/** Daily planner: time-based schedule, priority tasks, upcoming deadlines and daily notes. */
export function PlannerPanel({ date, onClose }: { date: string; onClose: () => void }) {
  const now = useNow('minute');
  const today = dateKey(now);
  const { open } = useUI();
  const [events, setEvents] = useEvents();
  const [tasks, setTasks] = useTasks();
  const [journal, setJournal] = usePersistentState<Record<string, string>>('cozy.journal', {});
  const go = (d: string) => open({ type: 'planner', date: d });

  const d = new Date(date + 'T00:00:00');
  const day = eventsOn(events, date);
  const allDay = day.filter((e) => !e.start);
  const timed = day.filter((e) => e.start);
  const nowHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const nowIndex = date === today ? timed.findIndex((e) => (e.start as string) > nowHM) : -1;

  const updateEvent = (id: string, patch: Partial<CalEvent>) => setEvents((l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const removeEvent = (id: string) => setEvents((l) => l.filter((e) => e.id !== id));
  const toggle = (id: string) => setTasks((l) => l.map((t) => (t.id === id ? toggleTask(t) : t)));

  const priority = sortTasks(
    tasks.filter((t) => !t.done && (t.priority === 'high' || t.deadline === date)),
    'smart',
  ).slice(0, 6);
  const weekAhead = shiftDay(date, 7);
  const upcoming = sortTasks(
    tasks.filter((t) => !t.done && t.deadline && t.deadline <= weekAhead && (t.deadline >= date || t.deadline < today)),
    'deadline',
  ).slice(0, 6);

  return (
    <Modal title="Planner harian" onClose={onClose} width={1060} tape="sky" accent="var(--sky-deep)">
      <div className={s.dateBar}>
        <button type="button" className={s.navBtn} onClick={() => go(shiftDay(date, -1))} aria-label="Hari sebelumnya">
          ‹
        </button>
        <h3 className={s.dateTitle}>
          {DAYS[d.getDay()]}, {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}
          {date === today && <span className={s.todayBadge}>hari ini</span>}
        </h3>
        <button type="button" className={s.navBtn} onClick={() => go(shiftDay(date, 1))} aria-label="Hari berikutnya">
          ›
        </button>
        {date !== today && (
          <button type="button" className={s.backToday} onClick={() => go(today)}>
            ke hari ini
          </button>
        )}
      </div>

      <div className={s.columns}>
        {/* ---------------- schedule ---------------- */}
        <section className={cx(s.col, s.schedule)}>
          <h4 className={s.colTitle}>jadwal</h4>
          <AddEvent onAdd={(title, start, end) => setEvents((l) => [...l, newEvent(date, title, start, end)])} />

          {allDay.length > 0 && (
            <ul className={s.allDay}>
              {allDay.map((e) => (
                <EventRow key={e.id} ev={e} onChange={(p) => updateEvent(e.id, p)} onDelete={() => removeEvent(e.id)} />
              ))}
            </ul>
          )}

          <ol className={s.timeline}>
            {timed.map((e, i) => (
              <li key={e.id}>
                {i === nowIndex && <NowLine time={nowHM} />}
                <EventRow ev={e} onChange={(p) => updateEvent(e.id, p)} onDelete={() => removeEvent(e.id)} past={date < today || (date === today && (e.end ?? e.start ?? '') < nowHM)} />
              </li>
            ))}
            {date === today && timed.length > 0 && nowIndex === -1 && <NowLine time={nowHM} />}
            {!day.length && <li className={s.empty}>belum ada jadwal — tambahkan di atas</li>}
          </ol>
        </section>

        <div className={s.side}>
          {/* ---------------- priority tasks ---------------- */}
          <section className={cx(s.col, s.pink)}>
            <h4 className={s.colTitle}>prioritas</h4>
            <ul className={s.taskList}>
              {priority.map((t) => (
                <li key={t.id} className={s.taskRow}>
                  <TaskCheck done={t.done} onToggle={() => toggle(t.id)} label={t.title} />
                  <span className={s.taskTitle}>{t.title}</span>
                  <PriorityDot priority={t.priority} />
                  <CategoryChip category={t.category} small />
                </li>
              ))}
              {!priority.length && <li className={s.emptySmall}>tidak ada tugas prioritas tinggi</li>}
            </ul>
          </section>

          {/* ---------------- upcoming deadlines ---------------- */}
          <section className={cx(s.col, s.yellow)}>
            <h4 className={s.colTitle}>tenggat mendatang</h4>
            <ul className={s.taskList}>
              {upcoming.map((t) => (
                <li key={t.id} className={s.taskRow}>
                  <TaskCheck done={t.done} onToggle={() => toggle(t.id)} label={t.title} />
                  <span className={s.taskTitle}>{t.title}</span>
                  <DeadlineTag task={t} />
                </li>
              ))}
              {!upcoming.length && <li className={s.emptySmall}>tidak ada tenggat 7 hari ke depan</li>}
            </ul>
            <button type="button" className={s.link} onClick={() => open({ type: 'tasks' })}>
              kelola semua tugas ›
            </button>
          </section>

          {/* ---------------- daily notes (shared with the journal) ---------------- */}
          <section className={cx(s.col, s.cream)}>
            <h4 className={s.colTitle}>catatan harian</h4>
            <textarea
              className={s.notes}
              value={journal[date] ?? ''}
              placeholder="catatan untuk hari ini…"
              onChange={(e) => setJournal((j) => ({ ...j, [date]: e.target.value }))}
            />
            <span className={s.savedHint}>tersimpan otomatis · sama dengan jurnal</span>
          </section>
        </div>
      </div>
    </Modal>
  );
}

function NowLine({ time }: { time: string }) {
  return (
    <div className={s.now}>
      <span>sekarang {time}</span>
    </div>
  );
}

function AddEvent({ onAdd }: { onAdd: (title: string, start: string | null, end: string | null) => void }) {
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const submit = () => {
    const t = title.trim();
    if (!t) return;
    onAdd(t, start || null, start && end ? end : null);
    setTitle('');
    setStart('');
    setEnd('');
  };
  return (
    <form
      className={s.addRow}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input type="time" className={s.time} value={start} onChange={(e) => setStart(e.target.value)} aria-label="Jam mulai" />
      <span className={s.dash}>–</span>
      <input type="time" className={s.time} value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Jam selesai" disabled={!start} />
      <input className={s.addInput} value={title} maxLength={60} placeholder="kegiatan baru…" onChange={(e) => setTitle(e.target.value)} aria-label="Nama kegiatan" />
      <button type="submit" className={s.addBtn} disabled={!title.trim()}>
        + tambah
      </button>
    </form>
  );
}

function EventRow({ ev, onChange, onDelete, past }: { ev: CalEvent; onChange: (p: Partial<CalEvent>) => void; onDelete: () => void; past?: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <motion.div layout className={cx(s.event, past && s.past, editing && s.eventEditing)}>
      <span className={s.eventTime}>{ev.start ? (ev.end ? `${ev.start}\n${ev.end}` : ev.start) : 'seharian'}</span>
      <span className={s.eventDot} />
      <div className={s.eventBody}>
        {editing ? (
          <>
            <input className={s.editTitle} value={ev.title} maxLength={60} onChange={(e) => onChange({ title: e.target.value })} autoFocus aria-label="Nama kegiatan" />
            <div className={s.editRow}>
              <input type="time" className={s.time} value={ev.start ?? ''} onChange={(e) => onChange({ start: e.target.value || null, end: e.target.value ? ev.end : null })} aria-label="Jam mulai" />
              <span className={s.dash}>–</span>
              <input type="time" className={s.time} value={ev.end ?? ''} disabled={!ev.start} onChange={(e) => onChange({ end: e.target.value || null })} aria-label="Jam selesai" />
              <input className={s.editNote} value={ev.note} maxLength={100} placeholder="catatan (opsional)" onChange={(e) => onChange({ note: e.target.value })} />
            </div>
          </>
        ) : (
          <button type="button" className={s.eventTitle} onClick={() => setEditing(true)} title="Klik untuk mengubah">
            {ev.title}
            {ev.note && <small>{ev.note}</small>}
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {editing ? (
          <motion.span className={s.eventActions} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <button type="button" className={s.del} onClick={onDelete}>
              hapus
            </button>
            <button type="button" className={s.ok} onClick={() => setEditing(false)}>
              selesai
            </button>
          </motion.span>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
