import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { useUI } from '../../state/ui';
import { Modal } from '../Modal/Modal';
import { COLORS, COLOR_LABEL, SWATCH, normalize, useCreateNote, useNotes, type Note } from './StickyNotes';
import s from './NotesPanel.module.css';

/** Sticky-note manager: every note on the board, searchable; create, edit, colour, pin, delete. */
export function NotesPanel({ onClose }: { onClose: () => void }) {
  const [raw, setNotes] = useNotes();
  const notes = normalize(raw);
  const create = useCreateNote();
  const { removeWidget } = useLayout();
  const { notify } = useUI();
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);

  const update = (id: string, patch: Partial<Note>) => setNotes((l) => normalize(l).map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)));
  const remove = (id: string) => {
    setNotes((l) => normalize(l).filter((n) => n.id !== id));
    removeWidget(`note:${id}`);
    setConfirm(null);
    notify('Catatan dihapus.');
  };

  const q = query.trim().toLowerCase();
  const shown = notes
    .filter((n) => !q || n.text.toLowerCase().includes(q) || n.kind.toLowerCase().includes(q))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  return (
    <Modal title="Catatan tempel" onClose={onClose} width={900} tape="yellow" accent="#F2C94C">
      <div className={s.toolbar}>
        <label className={s.search}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M13 13 L17 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="cari catatan…" aria-label="Cari catatan" />
        </label>
        <span className={s.count}>
          {notes.length} catatan · {notes.filter((n) => n.pinned).length} disematkan
        </span>
        <button
          type="button"
          className={s.newBtn}
          onClick={() => {
            if (create({ x: 900, y: 600 })) notify('Catatan baru ditempel di papan.');
          }}
        >
          + catatan baru
        </button>
      </div>

      <div className={s.grid}>
        <AnimatePresence initial={false}>
          {shown.map((n, i) => (
            <motion.div
              key={n.id}
              layout
              className={cx(s.card, n.pinned && s.cardPinned)}
              style={{ background: SWATCH[n.color], rotate: ((i % 5) - 2) * 0.8 }}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              <div className={s.cardHead}>
                <input className={s.kind} value={n.kind} maxLength={14} onChange={(e) => update(n.id, { kind: e.target.value })} aria-label="Label catatan" />
                <button
                  type="button"
                  className={cx(s.pin, n.pinned && s.pinOn)}
                  onClick={() => update(n.id, { pinned: !n.pinned })}
                  aria-pressed={!!n.pinned}
                  title={n.pinned ? 'Lepas sematan' : 'Sematkan'}
                >
                  <svg viewBox="0 0 20 20" aria-hidden>
                    <path d="M7 2 H13 L12 8 L15 11 H5 L8 8 Z M10 11 V18" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              <textarea className={s.text} value={n.text} maxLength={140} placeholder="tulis sesuatu…" onChange={(e) => update(n.id, { text: e.target.value })} aria-label={`Isi catatan ${n.kind}`} />
              <div className={s.cardFoot}>
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={cx(s.swatch, n.color === c && s.swatchOn)}
                    style={{ background: SWATCH[c] }}
                    onClick={() => update(n.id, { color: c })}
                    aria-label={`Warna ${COLOR_LABEL[c]}`}
                    title={COLOR_LABEL[c]}
                  />
                ))}
                {confirm === n.id ? (
                  <span className={s.confirm}>
                    <button type="button" onClick={() => remove(n.id)}>
                      hapus?
                    </button>
                    <button type="button" onClick={() => setConfirm(null)}>
                      batal
                    </button>
                  </span>
                ) : (
                  <button type="button" className={s.del} onClick={() => setConfirm(n.id)} aria-label="Hapus catatan">
                    hapus
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {!shown.length && <p className={s.empty}>{notes.length ? 'tidak ada catatan yang cocok' : 'belum ada catatan'}</p>}
      </div>
      <p className={s.hint}>Semua perubahan tersimpan otomatis dan langsung terlihat di papan. Catatan yang disematkan selalu tampil paling atas.</p>
    </Modal>
  );
}
