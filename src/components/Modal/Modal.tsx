import { motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBoardScale } from '../Board/Board';
import { WashiTape } from '../ornaments/Ornaments';
import s from './Modal.module.css';

type ModalProps = {
  title: string;
  onClose: () => void;
  width?: number;
  tape?: 'pink' | 'sky' | 'sage' | 'yellow';
  accent?: string;
  children: ReactNode;
};

/** A sheet of paper laid over the board. Esc or a click outside closes it. */
export function Modal({ title, onClose, width = 560, tape = 'yellow', accent = 'var(--orange)', children }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const scale = useBoardScale();
  const host = typeof document !== 'undefined' ? document.getElementById('modal-root') : null;

  const content = (
    <motion.div
      className={s.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={s.scaler} style={{ transform: `scale(${scale})` }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={s.sheet}
        style={{ width, ['--accent' as string]: accent }}
        initial={{ opacity: 0, y: 30, rotate: -2, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, rotate: -0.6, scale: 1 }}
        exit={{ opacity: 0, y: 20, rotate: 1, scale: 0.97, transition: { duration: 0.16 } }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
      >
        <WashiTape color={tape} width={110} style={{ top: -15, left: '50%', marginLeft: -55, transform: 'rotate(-3deg)' }} />
        <header className={s.head}>
          <h2 className={s.title}>{title}</h2>
          <button type="button" className={s.close} onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </header>
        <div className={s.body}>{children}</div>
      </motion.div>
      </div>
    </motion.div>
  );

  return host ? createPortal(content, host) : content;
}
