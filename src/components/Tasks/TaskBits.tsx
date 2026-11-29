import { motion } from 'framer-motion';
import { cx } from '../../lib/cx';
import { CATEGORY, PRIORITY, deadlineLabel, deadlineState, type Category, type Priority, type Task } from '../../state/tasks';
import s from './TaskBits.module.css';

export function CategoryChip({ category, small }: { category: Category; small?: boolean }) {
  const c = CATEGORY[category];
  return (
    <span className={cx(s.chip, small && s.small)} style={{ background: c.color, color: c.ink }}>
      {c.label}
    </span>
  );
}

export function PriorityDot({ priority }: { priority: Priority }) {
  return <span className={s.dot} style={{ background: PRIORITY[priority].color }} title={`Prioritas ${PRIORITY[priority].label.toLowerCase()}`} />;
}

export function DeadlineTag({ task }: { task: Task }) {
  if (!task.deadline) return null;
  const st = deadlineState(task);
  return (
    <span className={cx(s.deadline, st && s[st], task.done && s.doneTag)}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <path d="M4 2.5 V13.5 M4 3 H12 L10 5.5 L12 8 H4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {deadlineLabel(task)}
    </span>
  );
}

/** Animated checkbox used by every task list. */
export function TaskCheck({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" className={cx(s.check, done && s.checked)} onClick={onToggle} aria-pressed={done} aria-label={done ? `Tandai belum: ${label}` : `Tandai selesai: ${label}`}>
      <svg viewBox="0 0 20 20" aria-hidden>
        <motion.path
          d="M4.5 10.5 L8.5 14.5 L15.5 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />
      </svg>
    </button>
  );
}
