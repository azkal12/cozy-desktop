import { usePersistentState, uid } from '../lib/storage';
import { dateKey } from '../lib/time';

export type Priority = 'low' | 'medium' | 'high';
export type Category = 'work' | 'personal' | 'learning' | 'creative' | 'important';

export type Task = {
  id: string;
  title: string;
  done: boolean;
  priority: Priority;
  category: Category;
  deadline: string | null; // 'YYYY-MM-DD'
  createdAt: number;
  completedAt: number | null;
};

export const PRIORITY: Record<Priority, { label: string; color: string; rank: number }> = {
  high: { label: 'Tinggi', color: '#E0664F', rank: 0 },
  medium: { label: 'Sedang', color: '#F2B33D', rank: 1 },
  low: { label: 'Rendah', color: '#8FB48A', rank: 2 },
};

export const CATEGORY: Record<Category, { label: string; color: string; ink: string }> = {
  work: { label: 'Kerja', color: '#A9D6E5', ink: '#2F5F6E' },
  personal: { label: 'Pribadi', color: '#F2B5B5', ink: '#8A4545' },
  learning: { label: 'Belajar', color: '#AFC4A5', ink: '#3F5E3A' },
  creative: { label: 'Kreatif', color: '#F9C99F', ink: '#8A4C1E' },
  important: { label: 'Penting', color: '#F28C6B', ink: '#FFFBF1' },
};

export const PRIORITIES = Object.keys(PRIORITY) as Priority[];
export const CATEGORIES = Object.keys(CATEGORY) as Category[];

const now = Date.now();
const STARTER: Task[] = [
  { id: 't1', title: 'Rapikan meja belajar', done: true, priority: 'low', category: 'personal', deadline: null, createdAt: now - 3, completedAt: now },
  { id: 't2', title: 'Baca 10 halaman buku', done: false, priority: 'medium', category: 'learning', deadline: null, createdAt: now - 2, completedAt: null },
  { id: 't3', title: 'Minum air 8 gelas', done: false, priority: 'low', category: 'personal', deadline: null, createdAt: now - 1, completedAt: null },
  { id: 't4', title: 'Jalan sore sebentar', done: false, priority: 'low', category: 'personal', deadline: null, createdAt: now, completedAt: null },
];

export const useTasks = () => usePersistentState<Task[]>('cozy.tasks', STARTER);

export function newTask(title: string, patch: Partial<Task> = {}): Task {
  return { id: uid(), title, done: false, priority: 'medium', category: 'personal', deadline: null, createdAt: Date.now(), completedAt: null, ...patch };
}

export const toggleTask = (t: Task): Task => ({ ...t, done: !t.done, completedAt: t.done ? null : Date.now() });

/* ---------------------------------------------------------------- queries */

export type SortKey = 'smart' | 'deadline' | 'priority' | 'created' | 'title';
export const SORTS: Record<SortKey, string> = {
  smart: 'otomatis',
  deadline: 'deadline',
  priority: 'prioritas',
  created: 'terbaru',
  title: 'nama A–Z',
};

const deadlineRank = (t: Task) => t.deadline ?? '9999-99-99';

export function sortTasks(list: Task[], key: SortKey): Task[] {
  const out = [...list];
  switch (key) {
    case 'deadline':
      return out.sort((a, b) => deadlineRank(a).localeCompare(deadlineRank(b)) || PRIORITY[a.priority].rank - PRIORITY[b.priority].rank);
    case 'priority':
      return out.sort((a, b) => PRIORITY[a.priority].rank - PRIORITY[b.priority].rank || deadlineRank(a).localeCompare(deadlineRank(b)));
    case 'created':
      return out.sort((a, b) => b.createdAt - a.createdAt);
    case 'title':
      return out.sort((a, b) => a.title.localeCompare(b.title, 'id'));
    default:
      // open first; then overdue/soonest deadline, then priority, then newest
      return out.sort(
        (a, b) =>
          Number(a.done) - Number(b.done) ||
          deadlineRank(a).localeCompare(deadlineRank(b)) ||
          PRIORITY[a.priority].rank - PRIORITY[b.priority].rank ||
          b.createdAt - a.createdAt,
      );
  }
}

export type DeadlineState = 'overdue' | 'today' | 'soon' | 'later' | null;

export function deadlineState(t: Task, today = dateKey(new Date())): DeadlineState {
  if (!t.deadline || t.done) return null;
  if (t.deadline < today) return 'overdue';
  if (t.deadline === today) return 'today';
  const days = (new Date(t.deadline + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / 86_400_000;
  return days <= 3 ? 'soon' : 'later';
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function deadlineLabel(t: Task, today = dateKey(new Date())): string {
  if (!t.deadline) return '';
  const st = deadlineState(t, today);
  if (st === 'today') return 'hari ini';
  if (st === 'overdue') return 'terlewat';
  const d = new Date(t.deadline + 'T00:00:00');
  const days = Math.round((d.getTime() - new Date(today + 'T00:00:00').getTime()) / 86_400_000);
  if (days === 1) return 'besok';
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

export const isCompletedOn = (t: Task, key: string) => t.done && t.completedAt !== null && dateKey(new Date(t.completedAt)) === key;
