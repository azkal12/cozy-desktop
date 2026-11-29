import { AnimatePresence, motion } from 'framer-motion';
import s from './Toast.module.css';

export function Toast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          className={s.toast}
          role="status"
          initial={{ opacity: 0, y: 20, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
