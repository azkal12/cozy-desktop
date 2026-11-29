import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { cx } from '../../lib/cx';
import { dateKey } from '../../lib/time';
import { deadlineState, newTask, sortTasks, toggleTask, useTasks, type Task } from '../../state/tasks';
import { useUI } from '../../state/ui';
import { CategoryChip, DeadlineTag, PriorityDot, TaskCheck } from '../Tasks/TaskBits';
import { Widget } from '../Widget/Widget';
import { PaperClip } from '../ornaments/Ornaments';
import s from './TodoCard.module.css';

export type { Task };
export { useTasks };

type Tab = 'semua' | 'hari ini' | 'selesai';

const inTab = (t: Task, tab: Tab, today: string) => {
  if (tab === 'selesai') return t.done;
  if (tab === 'hari ini') {
    const st = deadlineState(t, today);
    return (!t.done && (st === 'today' || st === 'overdue')) || (t.done && t.completedAt !== null && dateKey(new Date(t.completedAt)) === today);
  }
  return true;
};

/** The paper to-do list on the board — a compact view of the task manager. */
export function TodoCard({ highlighted }: { highlighted?: boolean }) {
  const [tasks, setTasks] = useTasks();
  const { open } = useUI();
  const [tab, setTab] = useState<Tab>('semua');
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const today = dateKey(new Date());
  const done = tasks.filter((t) => t.done).length;
  const ratio = tasks.length ? done / tasks.length : 0;
  const shown = sortTasks(tasks.filter((t) => inTab(t, tab, today)), 'smart');

  const toggle = (id: string) => setTasks((list) => list.map((t) => (t.id === id ? toggleTask(t) : t)));
  const add = () => {
    const title = draft.trim();
    if (title) setTasks((list) => [...list, newTask(title, tab === 'hari ini' ? { deadline: today } : {})]);
    setDraft('');
    setAdding(false);
  };

  return (
    <Widget id="todo" rotate={-1.6} z={4} highlighted={highlighted} className={s.board} label="To-do hari ini" resizeKind="todo">
      <div className={s.clip} aria-hidden>
        <div className={s.clipBody} />
        <div className={s.clipSlot} />
      </div>

      <div className={s.sheet}>
        <header className={s.header}>
          <div className={s.titleRow}>
            <h2 className={s.title}>To-do Hari Ini</h2>
            <button type="button" className={s.manage} onClick={() => open({ type: 'tasks' })}>
              kelola ›
            </button>
          </div>
          <div className={s.progressRow}>
            <div className={s.track} role="progressbar" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={done}>
              <motion.div className={s.fill} animate={{ width: `${ratio * 100}%` }} transition={{ type: 'spring', stiffness: 160, damping: 24 }} />
            </div>
            <span className={s.count}>
              {done}/{tasks.length} selesai
            </span>
          </div>
          <div className={s.tabs} role="tablist">
            {(['semua', 'hari ini', 'selesai'] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={cx(s.tab, tab === t && s.tabOn)} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
        </header>

        <ul className={s.list}>
          <AnimatePresence initial={false}>
            {shown.map((task) => (
              <motion.li
                key={task.id}
                className={s.item}
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.22 }}
              >
                <TaskCheck done={task.done} onToggle={() => toggle(task.id)} label={task.title} />
                <button type="button" className={s.body} onClick={() => open({ type: 'tasks', focus: task.id })} title="Klik untuk mengubah">
                  <span className={cx(s.text, task.done && s.textDone)}>{task.title}</span>
                  <span className={s.meta}>
                    <PriorityDot priority={task.priority} />
                    <CategoryChip category={task.category} small />
                    <DeadlineTag task={task} />
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
          {shown.length === 0 && (
            <li className={s.empty}>{tab === 'selesai' ? 'belum ada yang selesai' : tab === 'hari ini' ? 'tidak ada tenggat hari ini' : 'belum ada tugas — tambahkan satu yuk'}</li>
          )}
        </ul>

        <footer className={s.footer}>
          {adding ? (
            <form
              className={s.addForm}
              onSubmit={(e) => {
                e.preventDefault();
                add();
              }}
            >
              <input
                autoFocus
                className={s.input}
                value={draft}
                maxLength={80}
                placeholder={tab === 'hari ini' ? 'tugas baru (tenggat hari ini)…' : 'tulis tugas baru…'}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && (setAdding(false), setDraft(''))}
                onBlur={add}
              />
            </form>
          ) : (
            <motion.button type="button" className={s.addBtn} onClick={() => setAdding(true)} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.95 }}>
              <span className={s.plus}>+</span> tambah tugas
            </motion.button>
          )}
        </footer>
      </div>
      <PaperClip style={{ right: 34, top: 22, transform: 'rotate(8deg)' }} color="#F28C45" />
    </Widget>
  );
}
