import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { uid, usePersistentState } from '../../lib/storage';
import { useUI } from '../../state/ui';
import { Widget } from '../Widget/Widget';
import s from './StickyNotes.module.css';

export type NoteColor = 'yellow' | 'pink' | 'sky' | 'sage' | 'cream' | 'orange';
export type Note = { id: string; kind: string; color: NoteColor; rotate: number; text: string; pinned?: boolean; updatedAt?: number };

const STARTER: Note[] = [
  { id: 'n1', kind: 'reminder', color: 'yellow', rotate: -5, text: 'jangan lupa minum air ya' },
  { id: 'n2', kind: 'ide', color: 'pink', rotate: 5, text: 'bikin playlist lo-fi buat belajar' },
  { id: 'n3', kind: 'catatan', color: 'sky', rotate: -3, text: 'kamu sudah hebat hari ini' },
];

export const COLORS: NoteColor[] = ['yellow', 'pink', 'sky', 'sage', 'cream', 'orange'];
export const COLOR_LABEL: Record<NoteColor, string> = { yellow: 'kuning', pink: 'pink', sky: 'biru', sage: 'hijau', cream: 'krem', orange: 'oranye' };
const PIN: Record<NoteColor, string> = { yellow: '#F28C45', pink: '#6FA9BE', sky: '#F2C94C', sage: '#F2B5B5', cream: '#AFC4A5', orange: '#6FA9BE' };
export const SWATCH: Record<NoteColor, string> = { yellow: '#F7D877', pink: '#F2B5B5', sky: '#A9D6E5', sage: '#AFC4A5', cream: '#FFF4DC', orange: '#F9B98A' };

/** Migrates notes saved by Phase 1 (which carried x/y) to the new shape. */
export const normalize = (list: Array<Note & { x?: number; y?: number }>): Note[] =>
  list.map(({ id, kind, color, rotate, text, pinned, updatedAt }) => ({ id, kind, color, rotate, text, pinned: !!pinned, updatedAt }));

export function useNotes() {
  return usePersistentState<Note[]>('cozy.notes', STARTER);
}

/** Creates a new note next to `near` on the first free spot. */
export function useCreateNote() {
  const [, setNotes] = useNotes();
  const { addDefault, freeSpot } = useLayout();
  const { notify } = useUI();
  return (near: { x: number; y: number }) => {
    const id = uid();
    // full size first; on a crowded board fall back to smaller notes (still resizable later)
    let rect = null;
    for (const [w, h] of [[206, 196], [180, 170], [160, 150]]) {
      rect = freeSpot(`note:${id}`, { x: near.x, y: near.y, w, h });
      if (rect) break;
    }
    if (!rect) {
      notify('Papan sudah penuh — geser beberapa widget dulu ya.');
      return;
    }
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    addDefault(`note:${id}`, rect);
    setNotes((list) => [...normalize(list), { id, kind: 'catatan', color, rotate: Math.round(Math.random() * 8 - 4), text: '' }]);
    return id;
  };
}

export function StickyNotes({ highlighted }: { highlighted?: boolean }) {
  const [notes, setNotes] = useNotes();
  const { removeWidget } = useLayout();
  const { notify } = useUI();
  const list = normalize(notes);

  const update = (id: string, patch: Partial<Note>) => setNotes((l) => normalize(l).map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)));
  const remove = (id: string) => {
    setNotes((l) => normalize(l).filter((n) => n.id !== id));
    removeWidget(`note:${id}`);
    notify('Catatan dihapus.');
  };

  return (
    <>
      {list.map((note, i) => (
        <StickyNote key={note.id} note={note} z={(note.pinned ? 45 : 20) + i} highlighted={highlighted} onChange={(p) => update(note.id, p)} onDelete={() => remove(note.id)} />
      ))}
    </>
  );
}

type NoteProps = {
  note: Note;
  z: number;
  highlighted?: boolean;
  onChange: (patch: Partial<Note>) => void;
  onDelete: () => void;
};

function StickyNote({ note, z, highlighted, onChange, onDelete }: NoteProps) {
  const [editing, setEditing] = useState(note.text === '');

  return (
    <Widget
      id={`note:${note.id}`}
      rotate={note.rotate}
      z={editing ? 50 : z}
      label={`Sticky note ${note.kind}`}
      highlighted={highlighted}
      className={cx(s.note, s[note.color], editing && s.editing, note.pinned && s.pinned)}
      onActivate={() => setEditing(true)}
      resizeKind="note"
    >
      <div className={s.head}>
        <svg className={cx(s.pin, note.pinned && s.pinBig)} viewBox="0 0 26 26" aria-hidden>
          <ellipse cx="15" cy="17" rx="8" ry="4.5" fill="#6B3A0E" opacity=".25" />
          <circle cx="13" cy="12" r="9" fill={note.pinned ? '#E0533D' : PIN[note.color]} />
          <circle cx="10" cy="9" r="3" fill="#FFFFFF" opacity=".55" />
        </svg>
        {editing ? (
          <input
            className={s.kindInput}
            value={note.kind}
            maxLength={14}
            onChange={(e) => onChange({ kind: e.target.value })}
            onBlur={(e) => {
              const section = e.currentTarget.closest('section');
              if (!e.relatedTarget || !section?.contains(e.relatedTarget as Node)) setEditing(false);
            }}
            aria-label="Label catatan"
          />
        ) : (
          <span className={s.kind}>{note.kind || 'catatan'}</span>
        )}
        {note.pinned && <span className={s.pinnedTag}>disematkan</span>}
      </div>

      {editing ? (
        <textarea
          className={s.text}
          value={note.text}
          maxLength={140}
          spellCheck={false}
          autoFocus
          placeholder="tulis sesuatu…"
          aria-label={`Isi catatan ${note.kind}`}
          onChange={(e) => onChange({ text: e.target.value })}
          onBlur={(e) => {
            // stay in edit mode while moving focus to the toolbar
            if (!e.relatedTarget || !e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) setEditing(false);
          }}
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
        />
      ) : (
        <p className={s.text} title="Klik untuk mengedit">
          {note.text || <span className={s.placeholder}>klik untuk menulis…</span>}
        </p>
      )}

      <AnimatePresence>
        {editing && (
          <motion.div className={s.toolbar} data-no-drag initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={cx(s.swatch, note.color === c && s.swatchOn)}
                style={{ background: SWATCH[c] }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChange({ color: c })}
                aria-label={`Warna ${c}`}
              />
            ))}
            <button
              type="button"
              className={cx(s.pinBtn, note.pinned && s.pinBtnOn)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChange({ pinned: !note.pinned })}
              aria-pressed={!!note.pinned}
              title={note.pinned ? 'Lepas sematan' : 'Sematkan (selalu di atas)'}
            >
              pin
            </button>
            <button type="button" className={s.delete} onMouseDown={(e) => e.preventDefault()} onClick={onDelete} aria-label="Hapus catatan">
              hapus
            </button>
            <button type="button" className={s.done} onMouseDown={(e) => e.preventDefault()} onClick={() => setEditing(false)}>
              selesai
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <span className={s.fold} aria-hidden />
    </Widget>
  );
}
