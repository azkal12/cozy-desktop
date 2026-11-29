import { useEffect, useRef } from 'react';
import { collides } from '../../layout/geometry';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { dateKey } from '../../lib/time';
import { HABIT_COLORS, currentStreak, isDone, isScheduled, rateOver, toggleCheckin, useHabitLog, useHabits } from '../../state/habits';
import { STAGES, useRewards } from '../../state/rewards';
import { useUI } from '../../state/ui';
import { Widget } from '../Widget/Widget';
import { WashiTape } from '../ornaments/Ornaments';
import { Drop, Flame, HabitIcon } from './Art';
import s from './HabitCard.module.css';

/** Mini scrapbook card on the board: today's habits with one-click check-in. */
export function HabitCard() {
  const [habits] = useHabits();
  const [log, setLog] = useHabitLog();
  const rewards = useRewards();
  const { open } = useUI();
  const { rectOf, obstaclesFor, freeSpot, addDefault } = useLayout();
  const today = dateKey(new Date());

  // the card is new in Phase 5: if a customised layout already uses its default
  // spot, move its default to the nearest free place once (never overlap)
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    const r = rectOf('habits');
    if (collides(r, obstaclesFor('habits'))) {
      const spot = freeSpot('habits', r);
      if (spot) addDefault('habits', spot);
    }
  }, [rectOf, obstaclesFor, freeSpot, addDefault]);

  const todays = habits.filter((h) => isScheduled(h, today));
  const rate = rateOver(habits, log, [today], today);
  const shown = todays.slice(0, 4);

  return (
    <Widget id="habits" rotate={1.2} z={4} label="Kebiasaan hari ini" className={s.card}>
      <WashiTape color="sage" width={86} style={{ top: -13, right: 26, transform: 'rotate(5deg)' }} />
      <header className={s.head}>
        <h3 className={s.title}>kebiasaan hari ini</h3>
        <span className={s.count}>
          {rate.done}/{rate.scheduled}
        </span>
        <button type="button" className={s.more} onClick={() => open({ type: 'habits' })}>
          semua ›
        </button>
      </header>

      {habits.length === 0 ? (
        <button type="button" className={s.emptyBtn} onClick={() => open({ type: 'habits' })}>
          + buat kebiasaan pertamamu
        </button>
      ) : (
        <ul className={s.list}>
          {shown.map((h) => {
            const done = isDone(log, h, today);
            const c = HABIT_COLORS[h.color];
            return (
              <li key={h.id}>
                <button
                  type="button"
                  className={cx(s.chip, done && s.chipDone)}
                  style={{ ['--hc' as string]: c.bg, ['--hs' as string]: c.strong, color: done ? '#FFFBF1' : c.ink }}
                  onClick={() => setLog((l) => toggleCheckin(l, h.id, today))}
                  aria-pressed={done}
                  title={done ? 'Batalkan check-in' : 'Check-in hari ini'}
                >
                  <HabitIcon icon={h.icon} size={18} />
                  <span className={s.name}>{h.name}</span>
                  {currentStreak(h, log, today) > 1 && (
                    <span className={s.streak}>
                      <Flame size={13} />
                      {currentStreak(h, log, today)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {todays.length > shown.length && (
            <li>
              <button type="button" className={s.moreChip} onClick={() => open({ type: 'habits' })}>
                +{todays.length - shown.length} lagi
              </button>
            </li>
          )}
          {todays.length === 0 && <li className={s.free}>tidak ada jadwal kebiasaan hari ini — hari bebas</li>}
        </ul>
      )}

      <footer className={s.foot}>
        <button type="button" className={s.garden} onClick={() => open({ type: 'habits', tab: 'kebun' })} title="Lihat kebun">
          <Drop size={15} /> {rewards.total} tetes · {STAGES[rewards.stage].label.toLowerCase()}
        </button>
        <span className={s.week} title="target mingguan">
          minggu ini {rewards.week.done}/{rewards.week.goal || '–'}
        </span>
      </footer>
    </Widget>
  );
}
