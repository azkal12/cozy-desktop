import { getStored, removeStored, setStored } from '../lib/storage';

/**
 * One-time upgrades of data saved by earlier phases, run before the app renders.
 * Works on the loaded store (database or localStorage). Never throws: on any
 * problem the old data is simply left untouched.
 */
export function migrateStorage() {
  const read = (k: string) => getStored<any>(k); // eslint-disable-line @typescript-eslint/no-explicit-any
  const write = (k: string, v: unknown) => setStored(k, v);

  // Phase 1–3 tasks were { id, text, done }
  const tasks = read('cozy.tasks');
  if (Array.isArray(tasks) && tasks.some((t) => t && 'text' in t && !('title' in t))) {
    const now = Date.now();
    write(
      'cozy.tasks',
      tasks.map((t, i) => ({
        id: t.id,
        title: t.title ?? t.text ?? '',
        done: !!t.done,
        priority: t.priority ?? 'medium',
        category: t.category ?? 'personal',
        deadline: t.deadline ?? null,
        createdAt: t.createdAt ?? now - (tasks.length - i),
        completedAt: t.done ? (t.completedAt ?? now) : null,
      })),
    );
  }

  // Phase 1–3 agenda was Record<date, string[]> → events
  const agenda = read('cozy.agenda');
  if (agenda && typeof agenda === 'object' && !Array.isArray(agenda) && read('cozy.events') === undefined) {
    const events: unknown[] = [];
    for (const [date, items] of Object.entries(agenda as Record<string, string[]>)) {
      (items ?? []).forEach((title, i) => events.push({ id: `m${date}${i}`, date, title, start: null, end: null, note: '' }));
    }
    write('cozy.events', events);
    removeStored('cozy.agenda');
  }
}
