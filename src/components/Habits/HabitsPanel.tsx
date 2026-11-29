import { AnimatePresence, motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { MONTHS, dateKey } from '../../lib/time';
import {
  ALL_DAYS,
  DAY_SHORT,
  HABIT_COLORS,
  SUGGESTIONS,
  bestStreak,
  currentStreak,
  isDone,
  isScheduled,
  monthOf,
  newHabit,
  rateOver,
  toggleCheckin,
  totalCheckins,
  useHabitLog,
  useHabits,
  weekOf,
  type Habit,
  type HabitColor,
} from '../../state/habits';
import { POINTS, STAGES, useRewards } from '../../state/rewards';
import { Modal } from '../Modal/Modal';
import { Drop, Flame, GrowthPlant, HabitIcon, ICONS, Pot } from './Art';
import s from './HabitsPanel.module.css';

type Tab = 'kebiasaan' | 'kebun';

export function HabitsPanel({ tab: initial = 'kebiasaan', onClose }: { tab?: Tab; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(initial);
  return (
    <Modal title={tab === 'kebun' ? 'Kebun kecilku' : 'Kebiasaan'} onClose={onClose} width={1000} tape="sage" accent="var(--sage-deep)">
      <div className={s.tabs} role="tablist">
        {(['kebiasaan', 'kebun'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={cx(s.tab, tab === t && s.tabOn)} onClick={() => setTab(t)}>
            {t === 'kebiasaan' ? 'kebiasaan' : 'kebun & tetes air'}
          </button>
        ))}
      </div>
      {tab === 'kebiasaan' ? <HabitsTab /> : <GardenTab />}
    </Modal>
  );
}

/* =================================================================== habits tab */

function HabitsTab() {
  const [habits, setHabits] = useHabits();
  const [log, setLog] = useHabitLog();
  const today = dateKey(new Date());
  const [view, setView] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [editing, setEditing] = useState<string | 'new' | null>(habits.length ? null : 'new');

  const todayRate = rateOver(habits, log, [today], today);
  const weekRate = rateOver(habits, log, weekOf(today), today);
  const monthDays = monthOf(view.y, view.m);
  const monthRate = rateOver(habits, log, monthDays, today);
  const best = habits.reduce((a, h) => Math.max(a, bestStreak(h, log, today)), 0);
  const current = habits.reduce((a, h) => Math.max(a, currentStreak(h, log, today)), 0);

  const toggle = (id: string, k: string) => setLog((l) => toggleCheckin(l, id, k));
  const save = (h: Habit) => setHabits((list) => (list.some((x) => x.id === h.id) ? list.map((x) => (x.id === h.id ? h : x)) : [...list, h]));
  const remove = (id: string) => {
    setHabits((list) => list.filter((h) => h.id !== id));
    setLog((l) => {
      const copy = { ...l };
      delete copy[id];
      return copy;
    });
    setEditing(null);
  };
  const shift = (d: number) =>
    setView(({ y, m }) => {
      const x = new Date(y, m + d, 1);
      return { y: x.getFullYear(), m: x.getMonth() };
    });

  return (
    <>
      {/* ---------- progress strip ---------- */}
      <div className={s.stats}>
        <Stat label="hari ini" value={`${todayRate.pct}%`} sub={`${todayRate.done}/${todayRate.scheduled} check-in`} ring={todayRate.pct} color="#7F9C76" />
        <Stat label="minggu ini" value={`${weekRate.pct}%`} sub="konsistensi" ring={weekRate.pct} color="#6FA9BE" />
        <Stat label={`${MONTHS[view.m].toLowerCase()}`} value={`${monthRate.pct}%`} sub={`${monthRate.done} dari ${monthRate.scheduled}`} ring={monthRate.pct} color="#F28C45" />
        <Stat label="streak" value={`${current}`} sub={`terbaik ${best} hari`} icon={<Flame size={22} />} />
        <Stat label="total" value={`${totalCheckins(log, habits)}`} sub="kebiasaan selesai" icon={<HabitIcon icon="heart" size={22} />} />
      </div>

      <div className={s.listHead}>
        <div className={s.monthNav}>
          <button type="button" onClick={() => shift(-1)} aria-label="Bulan sebelumnya">
            ‹
          </button>
          <span>
            riwayat {MONTHS[view.m]} {view.y}
          </span>
          <button type="button" onClick={() => shift(1)} aria-label="Bulan berikutnya" disabled={view.y === new Date().getFullYear() && view.m === new Date().getMonth()}>
            ›
          </button>
        </div>
        <button type="button" className={s.addBtn} onClick={() => setEditing('new')}>
          + kebiasaan baru
        </button>
      </div>

      <AnimatePresence initial={false}>
        {editing === 'new' && (
          <motion.div key="new" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
            <HabitForm
              onSave={(h) => {
                save(h);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
              existing={habits.map((h) => h.name)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className={s.grid}>
        {habits.map((h, i) =>
          editing === h.id ? (
            <HabitForm key={h.id} habit={h} onSave={(x) => (save(x), setEditing(null))} onCancel={() => setEditing(null)} onDelete={() => remove(h.id)} />
          ) : (
            <HabitCardBig key={h.id} habit={h} index={i} today={today} monthDays={monthDays} onToggle={(k) => toggle(h.id, k)} onEdit={() => setEditing(h.id)} />
          ),
        )}
        {!habits.length && editing !== 'new' && <p className={s.empty}>belum ada kebiasaan — mulai dari satu yang kecil saja</p>}
      </div>
    </>
  );
}

function Stat({ label, value, sub, ring, color, icon }: { label: string; value: string; sub: string; ring?: number; color?: string; icon?: ReactNode }) {
  const C = 2 * Math.PI * 20;
  return (
    <div className={s.stat}>
      {ring !== undefined ? (
        <svg viewBox="0 0 50 50" className={s.ring} aria-hidden>
          <circle cx="25" cy="25" r="20" fill="none" stroke="#EFE2CC" strokeWidth="6" />
          <circle cx="25" cy="25" r="20" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - ring / 100)} transform="rotate(-90 25 25)" style={{ transition: 'stroke-dashoffset 500ms ease' }} />
        </svg>
      ) : (
        <span className={s.statIcon}>{icon}</span>
      )}
      <div>
        <span className={s.statLabel}>{label}</span>
        <strong>{value}</strong>
        <span className={s.statSub}>{sub}</span>
      </div>
    </div>
  );
}

function HabitCardBig({ habit: h, index, today, monthDays, onToggle, onEdit }: { habit: Habit; index: number; today: string; monthDays: string[]; onToggle: (k: string) => void; onEdit: () => void }) {
  const [log] = useHabitLog();
  const c = HABIT_COLORS[h.color];
  const doneToday = isDone(log, h, today);
  const streak = currentStreak(h, log, today);
  const best = bestStreak(h, log, today);
  const mRate = rateOver([h], log, monthDays, today);
  const firstOffset = (new Date(monthDays[0] + 'T00:00:00').getDay() + 6) % 7;

  return (
    <motion.article className={s.card} style={{ ['--hc' as string]: c.bg, ['--hs' as string]: c.strong, rotate: ((index % 3) - 1) * 0.7 }} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <span className={s.tape} aria-hidden />
      <header className={s.cardHead}>
        <span className={s.iconBubble} style={{ color: c.ink }}>
          <HabitIcon icon={h.icon} />
        </span>
        <div className={s.cardTitle}>
          <h4>{h.name}</h4>
          <span>{h.days.length === 7 ? 'setiap hari' : ALL_DAYS.filter((d) => h.days.includes(d)).map((d) => DAY_SHORT[d]).join(' · ')}</span>
        </div>
        <button type="button" className={s.editBtn} onClick={onEdit}>
          ubah
        </button>
      </header>

      <div className={s.todayRow}>
        <button type="button" className={cx(s.checkBig, doneToday && s.checkBigOn)} onClick={() => onToggle(today)} aria-pressed={doneToday}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M4.5 10.5 L8.5 14.5 L15.5 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {doneToday ? 'selesai hari ini' : isScheduled(h, today) ? 'check-in hari ini' : 'check-in (hari bebas)'}
        </button>
        <span className={s.streak} title="streak sekarang">
          <Flame /> {streak} hari
        </span>
        <span className={s.best}>terbaik {best}</span>
      </div>

      {/* this week */}
      <div className={s.week}>
        {weekOf(today).map((k) => {
          const d = new Date(k + 'T00:00:00');
          const future = k > today;
          const sched = isScheduled(h, k);
          const done = isDone(log, h, k);
          return (
            <button
              key={k}
              type="button"
              className={cx(s.wDay, done && s.wDone, !sched && s.wFree, k === today && s.wToday)}
              disabled={future}
              onClick={() => onToggle(k)}
              title={`${DAY_SHORT[d.getDay()]} ${d.getDate()}${done ? ' — selesai' : ''}`}
            >
              <span>{DAY_SHORT[d.getDay()].slice(0, 1)}</span>
            </button>
          );
        })}
      </div>

      {/* month history */}
      <div className={s.month}>
        {Array.from({ length: firstOffset }, (_, i) => (
          <i key={`b${i}`} className={s.mBlank} />
        ))}
        {monthDays.map((k) => {
          const done = isDone(log, h, k);
          const out = k > today;
          return (
            <button
              key={k}
              type="button"
              className={cx(s.mDay, done && s.mDone, !isScheduled(h, k) && s.mFree, k === today && s.mToday)}
              disabled={out}
              onClick={() => onToggle(k)}
              title={`${Number(k.slice(8))} ${MONTHS[Number(k.slice(5, 7)) - 1]}${done ? ' — selesai' : ''}`}
              aria-label={`${k}${done ? ' selesai' : ''}`}
            />
          );
        })}
      </div>
      <p className={s.monthPct}>
        {mRate.pct}% bulan ini · {mRate.done}/{mRate.scheduled}
      </p>
    </motion.article>
  );
}

function HabitForm({ habit, onSave, onCancel, onDelete, existing = [] }: { habit?: Habit; onSave: (h: Habit) => void; onCancel: () => void; onDelete?: () => void; existing?: string[] }) {
  const [draft, setDraft] = useState<Habit>(() => habit ?? newHabit({ name: '' }));
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<Habit>) => setDraft((d) => ({ ...d, ...p }));
  const valid = draft.name.trim() && draft.days.length;
  const sugg = SUGGESTIONS.filter((x) => !existing.includes(x.name));

  return (
    <form
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ ...draft, name: draft.name.trim() });
      }}
    >
      <h4 className={s.formTitle}>{habit ? 'ubah kebiasaan' : 'kebiasaan baru'}</h4>
      {!habit && sugg.length > 0 && (
        <div className={s.suggest}>
          <span>ide:</span>
          {sugg.map((x) => (
            <button key={x.name} type="button" onClick={() => set({ name: x.name, icon: x.icon, color: x.color })}>
              <HabitIcon icon={x.icon} size={15} /> {x.name}
            </button>
          ))}
        </div>
      )}
      <div className={s.formRow}>
        <span>nama</span>
        <input autoFocus value={draft.name} maxLength={40} placeholder="mis. membaca 10 menit" onChange={(e) => set({ name: e.target.value })} aria-label="Nama kebiasaan" />
      </div>
      <div className={s.formRow}>
        <span>ikon</span>
        <div className={s.pickers}>
          {ICONS.map((ic) => (
            <button key={ic} type="button" className={cx(s.iconPick, draft.icon === ic && s.pickOn)} onClick={() => set({ icon: ic })} aria-label={`Ikon ${ic}`}>
              <HabitIcon icon={ic} size={20} />
            </button>
          ))}
        </div>
      </div>
      <div className={s.formRow}>
        <span>warna</span>
        <div className={s.pickers}>
          {(Object.keys(HABIT_COLORS) as HabitColor[]).map((col) => (
            <button key={col} type="button" className={cx(s.colorPick, draft.color === col && s.pickOn)} style={{ background: HABIT_COLORS[col].bg }} onClick={() => set({ color: col })} aria-label={`Warna ${col}`} />
          ))}
        </div>
      </div>
      <div className={s.formRow}>
        <span>jadwal</span>
        <div className={s.pickers}>
          {ALL_DAYS.map((d) => (
            <button
              key={d}
              type="button"
              className={cx(s.dayPick, draft.days.includes(d) && s.pickOn)}
              onClick={() => setDraft((cur) => ({ ...cur, days: cur.days.includes(d) ? cur.days.filter((x) => x !== d) : [...cur.days, d] }))}
            >
              {DAY_SHORT[d]}
            </button>
          ))}
          <button type="button" className={s.allDays} onClick={() => set({ days: [...ALL_DAYS] })}>
            setiap hari
          </button>
        </div>
      </div>
      <div className={s.formFoot}>
        {onDelete &&
          (confirm ? (
            <>
              <span className={s.confirm}>hapus kebiasaan & riwayatnya?</span>
              <button type="button" className={s.danger} onClick={onDelete}>
                ya, hapus
              </button>
              <button type="button" className={s.ghost} onClick={() => setConfirm(false)}>
                batal
              </button>
            </>
          ) : (
            <button type="button" className={s.dangerLink} onClick={() => setConfirm(true)}>
              hapus
            </button>
          ))}
        <span className={s.spacer} />
        <button type="button" className={s.ghost} onClick={onCancel}>
          batal
        </button>
        <button type="submit" className={s.save} disabled={!valid}>
          simpan
        </button>
      </div>
    </form>
  );
}

/* =================================================================== garden tab */

function GardenTab() {
  const r = useRewards();
  const stage = STAGES[r.stage];
  const next = r.nextAt;
  const prevAt = stage.at;
  const pct = next === null ? 100 : Math.round(((r.total - prevAt) / (next - prevAt)) * 100);

  return (
    <div className={s.garden}>
      <section className={s.plantCard}>
        <svg viewBox="1700 640 290 440" className={s.plantArt} aria-hidden>
          <ellipse cx="1842" cy="1062" rx="110" ry="12" fill="#6B3A0E" opacity=".15" />
          <GrowthPlant stage={r.stage} thirsty={r.thirsty} />
          <Pot />
        </svg>
        <div className={s.stageRow}>
          {STAGES.map((st, i) => (
            <span key={st.key} className={cx(s.stageDot, i <= r.stage && s.stageOn)} title={st.label} />
          ))}
        </div>
        <h3 className={s.stageName}>{stage.label}</h3>
        {r.thirsty && <p className={s.thirsty}>tanamanmu sedikit haus — satu kegiatan kecil sudah cukup untuk menyiramnya. Ia tidak akan layu.</p>}
        <div className={s.growTrack}>
          <motion.i animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
        </div>
        <p className={s.growText}>{next === null ? 'sudah dewasa dan berbunga — terima kasih sudah merawatnya' : `${r.total} / ${next} tetes menuju ${STAGES[r.stage + 1].label.toLowerCase()}`}</p>
      </section>

      <div className={s.gardenSide}>
        <section className={s.dropsCard}>
          <div className={s.dropsTotal}>
            <Drop size={30} />
            <strong>{r.total}</strong>
            <span>tetes air terkumpul</span>
          </div>
          <ul className={s.breakdown}>
            <li>
              <span>tugas selesai</span>
              <b>+{POINTS.task}</b>
              <em>{r.byKind.task}</em>
            </li>
            <li>
              <span>sesi fokus selesai</span>
              <b>+{POINTS.focus}</b>
              <em>{r.byKind.focus}</em>
            </li>
            <li>
              <span>check-in kebiasaan</span>
              <b>+{POINTS.habit}</b>
              <em>{r.byKind.habit}</em>
            </li>
            <li>
              <span>target mingguan tercapai</span>
              <b>+{POINTS.weekly}</b>
              <em>{r.byKind.weekly}</em>
            </li>
          </ul>
        </section>

        <section className={s.weekCard}>
          <h4>target minggu ini</h4>
          <div className={s.weekTrack}>
            <motion.i animate={{ width: `${r.week.pct}%` }} className={r.week.reached ? s.weekDone : undefined} />
          </div>
          <p>
            {r.week.goal === 0
              ? 'buat kebiasaan dulu untuk punya target mingguan'
              : r.week.reached
                ? `tercapai! ${r.week.done} check-in minggu ini (+${POINTS.weekly} tetes)`
                : `${r.week.done} / ${r.week.goal} check-in (${r.weeklyPct}% dari ${r.week.scheduled} jadwal)`}
          </p>
          <div className={s.targetPick}>
            <span>target</span>
            {[50, 70, 90].map((p) => (
              <button key={p} type="button" className={cx(s.pPick, r.weeklyPct === p && s.pickOn)} onClick={() => r.setWeeklyPct(p)}>
                {p}%
              </button>
            ))}
          </div>
        </section>

        <p className={s.gentle}>
          Tetes air hanyalah penyiram tanaman kecilmu — bukan nilai dirimu. Hari yang terlewat tidak mengurangi apa pun; tanamanmu tidak akan layu.
        </p>
      </div>
    </div>
  );
}
