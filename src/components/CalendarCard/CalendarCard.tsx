import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { cx } from '../../lib/cx';
import { MONTHS, WEEK_HEAD, dateKey, useNow } from '../../lib/time';
import { usePrefs } from '../../state/prefs';
import { eventsOn, newEvent, timeLabel, useEvents } from '../../state/events';
import { useTasks } from '../../state/tasks';
import { useUI } from '../../state/ui';
import { Widget } from '../Widget/Widget';
import s from './CalendarCard.module.css';

/** Monthly paper calendar: events + task deadlines, selected day's agenda underneath. */
export function CalendarCard({ highlighted }: { highlighted?: boolean }) {
  const [prefs] = usePrefs();
  const now = useNow('minute');
  const todayKey = dateKey(now);
  const { open } = useUI();
  const [view, setView] = useState(() => ({ y: now.getFullYear(), m: now.getMonth() }));
  const [selected, setSelected] = useState(todayKey);
  const [events, setEvents] = useEvents();
  const [tasks] = useTasks();
  const [adding, setAdding] = useState(false);

  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const offset = (first.getDay() + 6) % 7; // Monday-first
    const days = new Date(view.y, view.m + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, i) => {
      const day = i - offset + 1;
      return day >= 1 && day <= days ? day : null;
    });
  }, [view]);

  const eventDays = useMemo(() => new Set(events.map((e) => e.date)), [events]);
  const deadlineDays = useMemo(() => new Set(tasks.filter((t) => t.deadline && !t.done).map((t) => t.deadline as string)), [tasks]);

  const shift = (delta: number) =>
    setView(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const goToday = () => {
    setView({ y: now.getFullYear(), m: now.getMonth() });
    setSelected(todayKey);
  };

  const selectedDate = new Date(selected + 'T00:00:00');
  const dayEvents = eventsOn(events, selected);
  const dayDeadlines = tasks.filter((t) => t.deadline === selected);
  const items = [
    ...dayEvents.map((e) => ({ key: e.id, time: timeLabel(e, prefs.timeFormat), text: e.title, kind: 'event' as const, done: false })),
    ...dayDeadlines.map((t) => ({ key: t.id, time: 'tenggat', text: t.title, kind: 'deadline' as const, done: t.done })),
  ];
  const openPlanner = (key = selected) => open({ type: 'planner', date: key });

  const quickAdd = (raw: string) => {
    const text = raw.trim();
    setAdding(false);
    if (!text) return;
    // "09:30 rapat tim" → timed event; otherwise all-day
    const m = text.match(/^(\d{1,2})[:.](\d{2})\s+(.+)$/);
    const ev = m ? newEvent(selected, m[3], `${m[1].padStart(2, '0')}:${m[2]}`) : newEvent(selected, text);
    setEvents((l) => [...l, ev]);
  };

  return (
    <Widget id="calendar" rotate={0.8} z={3} highlighted={highlighted} className={s.card} label="Kalender">
      <div className={s.rings} aria-hidden>
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className={s.ring} />
        ))}
      </div>

      <header className={s.header}>
        <button type="button" className={s.nav} onClick={() => shift(-1)} aria-label="Bulan sebelumnya">
          ‹
        </button>
        <motion.div key={`${view.y}-${view.m}`} className={s.monthWrap} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
          <span className={s.month}>{MONTHS[view.m]}</span>
          <span className={s.year}>{view.y}</span>
        </motion.div>
        <button type="button" className={s.todayBtn} onClick={goToday} title="Kembali ke hari ini">
          hari ini
        </button>
        <button type="button" className={s.nav} onClick={() => shift(1)} aria-label="Bulan berikutnya">
          ›
        </button>
      </header>

      <div className={s.grid}>
        {WEEK_HEAD.map((d, i) => (
          <span key={d} className={cx(s.weekday, i === 6 && s.sunday)}>
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={i} className={s.blank} />;
          const key = dateKey(new Date(view.y, view.m, day));
          const isToday = key === todayKey;
          const isSelected = key === selected;
          const hasEvent = eventDays.has(key);
          const hasDeadline = deadlineDays.has(key);
          return (
            <button
              key={i}
              type="button"
              className={cx(s.day, i % 7 === 6 && s.sunday, isToday && s.today, isSelected && !isToday && s.selected)}
              onClick={() => {
                setSelected(key);
                setAdding(false);
              }}
              onDoubleClick={() => openPlanner(key)}
              aria-label={`${day} ${MONTHS[view.m]}${hasEvent ? ', ada acara' : ''}${hasDeadline ? ', ada tenggat' : ''}`}
              title="klik: lihat agenda · klik ganda: buka planner"
            >
              {day}
              {(hasEvent || hasDeadline) && (
                <span className={s.marks}>
                  {hasEvent && <i className={s.dotEvent} />}
                  {hasDeadline && <i className={s.dotDeadline} />}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className={s.agenda}>
        <div className={s.agendaHead}>
          <span className={s.agendaTag}>agenda</span>
          <span className={s.agendaDate}>
            {selected === todayKey ? 'hari ini' : `${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()]}`}
          </span>
          <button type="button" className={s.agendaAdd} onClick={() => setAdding(true)}>
            + acara
          </button>
          <button type="button" className={s.agendaAdd} onClick={() => openPlanner()}>
            planner ›
          </button>
        </div>
        <ul className={s.agendaList}>
          {adding && (
            <li>
              <input
                autoFocus
                className={s.agendaInput}
                maxLength={60}
                placeholder="mis. 09:30 rapat tim"
                onBlur={(e) => quickAdd(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') quickAdd(e.currentTarget.value);
                  if (e.key === 'Escape') setAdding(false);
                }}
              />
            </li>
          )}
          {items.slice(0, adding ? 2 : 3).map((it) => (
            <li key={it.key} className={s.agendaItem}>
              <span className={it.kind === 'event' ? s.bullet : s.flag} />
              <span className={s.agendaTime}>{it.time}</span>
              <span className={cx(s.agendaText, it.done && s.agendaDone)}>{it.text}</span>
            </li>
          ))}
          {items.length > (adding ? 2 : 3) && (
            <li>
              <button type="button" className={s.more} onClick={() => openPlanner()}>
                +{items.length - (adding ? 2 : 3)} lagi di planner
              </button>
            </li>
          )}
          {!items.length && !adding && <li className={s.agendaEmpty}>kosong — klik “+ acara” atau buka planner</li>}
        </ul>
      </section>
    </Widget>
  );
}
