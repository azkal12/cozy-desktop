import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/cx';
import { dateKey } from '../../lib/time';
import {
  CATEGORIES,
  CATEGORY,
  PRIORITIES,
  PRIORITY,
  SORTS,
  newTask,
  sortTasks,
  toggleTask,
  useTasks,
  type Category,
  type Priority,
  type SortKey,
  type Task,
} from '../../state/tasks';
import { Modal } from '../Modal/Modal';
import { CategoryChip, DeadlineTag, PriorityDot, TaskCheck } from './TaskBits';
import s from './TasksPanel.module.css';

type Status = 'semua' | 'aktif' | 'selesai';

/** Full task manager: create, edit, delete, complete, priority, deadline, category, filter, search, sort. */
export function TasksPanel({ focus, onClose }: { focus?: string; onClose: () => void }) {
  const [tasks, setTasks] = useTasks();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('aktif');
  const [cat, setCat] = useState<Category | 'semua'>('semua');
  const [prio, setPrio] = useState<Priority | 'semua'>('semua');
  const [sort, setSort] = useState<SortKey>('smart');
  const [openId, setOpenId] = useState<string | null>(focus ?? null);

  // when opened on a specific task make sure it is visible
  useEffect(() => {
    if (focus) setStatus('semua');
  }, [focus]);

  const update = (id: string, patch: Partial<Task>) => setTasks((l) => l.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const remove = (id: string) => setTasks((l) => l.filter((t) => t.id !== id));
  const toggle = (id: string) => setTasks((l) => l.map((t) => (t.id === id ? toggleTask(t) : t)));

  const q = query.trim().toLowerCase();
  const shown = sortTasks(
    tasks.filter(
      (t) =>
        (status === 'semua' || (status === 'aktif' ? !t.done : t.done)) &&
        (cat === 'semua' || t.category === cat) &&
        (prio === 'semua' || t.priority === prio) &&
        (!q || t.title.toLowerCase().includes(q) || CATEGORY[t.category].label.toLowerCase().includes(q)),
    ),
    sort,
  );

  const done = tasks.filter((t) => t.done).length;

  return (
    <Modal title="Tugas-tugasku" onClose={onClose} width={900} tape="pink" accent="var(--pink)">
      <NewTaskForm onAdd={(t) => setTasks((l) => [...l, t])} />

      <div className={s.progress}>
        <div className={s.track}>
          <motion.i animate={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
        </div>
        <span>
          {done} dari {tasks.length} selesai
        </span>
      </div>

      <div className={s.toolbar}>
        <label className={s.search}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M13 13 L17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="cari tugas…" aria-label="Cari tugas" />
        </label>
        <Segmented value={status} options={['aktif', 'selesai', 'semua']} onChange={setStatus} />
        <label className={s.sort}>
          urutkan
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={s.filters}>
        <span className={s.filterLabel}>kategori</span>
        <button type="button" className={cx(s.pill, cat === 'semua' && s.pillOn)} onClick={() => setCat('semua')}>
          semua
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className={cx(s.pill, cat === c && s.pillOn)}
            style={cat === c ? { background: CATEGORY[c].color, borderColor: CATEGORY[c].color, color: CATEGORY[c].ink } : undefined}
            onClick={() => setCat(cat === c ? 'semua' : c)}
          >
            {CATEGORY[c].label}
          </button>
        ))}
        <span className={s.filterLabel} style={{ marginLeft: 14 }}>
          prioritas
        </span>
        <button type="button" className={cx(s.pill, prio === 'semua' && s.pillOn)} onClick={() => setPrio('semua')}>
          semua
        </button>
        {PRIORITIES.map((p) => (
          <button key={p} type="button" className={cx(s.pill, prio === p && s.pillOn)} onClick={() => setPrio(prio === p ? 'semua' : p)}>
            <PriorityDot priority={p} /> {PRIORITY[p].label}
          </button>
        ))}
      </div>

      <ul className={s.list}>
        <AnimatePresence initial={false}>
          {shown.map((t) => (
            <motion.li key={t.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} className={cx(s.row, openId === t.id && s.rowOpen)}>
              <div className={s.rowMain}>
                <TaskCheck done={t.done} onToggle={() => toggle(t.id)} label={t.title} />
                <button type="button" className={s.rowBody} onClick={() => setOpenId(openId === t.id ? null : t.id)} aria-expanded={openId === t.id}>
                  <span className={cx(s.rowTitle, t.done && s.rowDone)}>{t.title}</span>
                  <span className={s.rowMeta}>
                    <PriorityDot priority={t.priority} />
                    <CategoryChip category={t.category} small />
                    <DeadlineTag task={t} />
                  </span>
                </button>
                <span className={s.editHint}>{openId === t.id ? 'tutup' : 'ubah'}</span>
              </div>
              <AnimatePresence initial={false}>
                {openId === t.id && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className={s.editorWrap}>
                    <TaskEditor task={t} onChange={(p) => update(t.id, p)} onDelete={() => remove(t.id)} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </AnimatePresence>
        {!shown.length && <li className={s.empty}>{tasks.length ? 'tidak ada tugas yang cocok dengan filter' : 'belum ada tugas'}</li>}
      </ul>
    </Modal>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: T[]; onChange: (v: T) => void }) {
  return (
    <div className={s.segmented} role="tablist">
      {options.map((o) => (
        <button key={o} type="button" role="tab" aria-selected={value === o} className={cx(s.seg, value === o && s.segOn)} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

/** Category + priority + deadline pickers shared by "new task" and the editor. */
function Fields({ category, priority, deadline, onChange }: { category: Category; priority: Priority; deadline: string | null; onChange: (p: Partial<Task>) => void }) {
  const today = dateKey(new Date());
  const tomorrow = dateKey(new Date(Date.now() + 86_400_000));
  return (
    <div className={s.fields}>
      <div className={s.field}>
        <span>kategori</span>
        <div className={s.options}>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={cx(s.opt, category === c && s.optOn)}
              style={category === c ? { background: CATEGORY[c].color, borderColor: CATEGORY[c].color, color: CATEGORY[c].ink } : undefined}
              onClick={() => onChange({ category: c })}
            >
              {CATEGORY[c].label}
            </button>
          ))}
        </div>
      </div>
      <div className={s.field}>
        <span>prioritas</span>
        <div className={s.options}>
          {PRIORITIES.map((p) => (
            <button key={p} type="button" className={cx(s.opt, priority === p && s.optOn)} onClick={() => onChange({ priority: p })}>
              <PriorityDot priority={p} /> {PRIORITY[p].label}
            </button>
          ))}
        </div>
      </div>
      <div className={s.field}>
        <span>tenggat</span>
        <div className={s.options}>
          <button type="button" className={cx(s.opt, deadline === today && s.optOn)} onClick={() => onChange({ deadline: today })}>
            hari ini
          </button>
          <button type="button" className={cx(s.opt, deadline === tomorrow && s.optOn)} onClick={() => onChange({ deadline: tomorrow })}>
            besok
          </button>
          <input type="date" className={s.date} value={deadline ?? ''} onChange={(e) => onChange({ deadline: e.target.value || null })} aria-label="Tanggal tenggat" />
          {deadline && (
            <button type="button" className={s.clear} onClick={() => onChange({ deadline: null })}>
              hapus tenggat
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function NewTaskForm({ onAdd }: { onAdd: (t: Task) => void }) {
  const [title, setTitle] = useState('');
  const [meta, setMeta] = useState<{ category: Category; priority: Priority; deadline: string | null }>({ category: 'personal', priority: 'medium', deadline: null });
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    const t = title.trim();
    if (!t) return;
    onAdd(newTask(t, meta));
    setTitle('');
    inputRef.current?.focus();
  };

  return (
    <form
      className={s.newForm}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className={s.newRow}>
        <input
          ref={inputRef}
          className={s.newInput}
          value={title}
          maxLength={80}
          placeholder="tugas baru…"
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => setExpanded(true)}
          aria-label="Judul tugas baru"
        />
        <button type="submit" className={s.addBtn} disabled={!title.trim()}>
          + tambah
        </button>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
            <Fields {...meta} onChange={(p) => setMeta((m) => ({ ...m, ...p }))} />
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function TaskEditor({ task, onChange, onDelete }: { task: Task; onChange: (p: Partial<Task>) => void; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className={s.editor}>
      <label className={s.titleEdit}>
        <span>judul</span>
        <input value={task.title} maxLength={80} onChange={(e) => onChange({ title: e.target.value })} onBlur={(e) => !e.target.value.trim() && onChange({ title: 'tanpa judul' })} />
      </label>
      <Fields category={task.category} priority={task.priority} deadline={task.deadline} onChange={onChange} />
      <div className={s.editorFoot}>
        <span className={s.created}>dibuat {new Date(task.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
        {confirm ? (
          <>
            <span className={s.confirmText}>hapus tugas ini?</span>
            <button type="button" className={s.delete} onClick={onDelete}>
              ya, hapus
            </button>
            <button type="button" className={s.cancel} onClick={() => setConfirm(false)}>
              batal
            </button>
          </>
        ) : (
          <button type="button" className={s.delete} onClick={() => setConfirm(true)}>
            hapus
          </button>
        )}
      </div>
    </div>
  );
}
