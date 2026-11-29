import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { LayoutActions } from '../Panels/Panels';
import { WashiTape } from '../ornaments/Ornaments';
import s from './Sidebar.module.css';

export type NavKey = 'home' | 'tasks' | 'calendar' | 'notes' | 'habits' | 'settings';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICONS: Record<NavKey, ReactNode> = {
  home: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <path d="M4.5 13.5 L14 5 L23.5 13.5" />
      <path d="M7.5 11.5 V22.5 Q7.5 23.5 8.5 23.5 H19.5 Q20.5 23.5 20.5 22.5 V11.5" />
      <path d="M12 23.5 V17.5 H16 V23.5" />
    </svg>
  ),
  tasks: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <rect x="5" y="4.5" width="18" height="20" rx="3.5" />
      <path d="M9 11 L11 13 L14.5 9.5" />
      <path d="M17 11.5 H19.5" />
      <path d="M9 18.5 H19.5" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <rect x="4.5" y="6.5" width="19" height="17" rx="3.5" />
      <path d="M4.5 11.5 H23.5 M9.5 4 V8.5 M18.5 4 V8.5" />
      <circle cx="10" cy="16.5" r="1" fill="currentColor" />
      <circle cx="14" cy="16.5" r="1" fill="currentColor" />
      <circle cx="18" cy="16.5" r="1" fill="currentColor" />
    </svg>
  ),
  notes: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <path d="M5.5 5.5 H22.5 V17 L17 22.5 H5.5Z" />
      <path d="M17 22.5 V17 H22.5" />
      <path d="M9.5 10.5 H18.5 M9.5 14.5 H15" />
    </svg>
  ),
  habits: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <path d="M14 24 V13" />
      <path d="M14 15 C14 10 10 7.5 5.5 8 C5.5 12.5 9 15 14 15Z" />
      <path d="M14 13 C14 8 17.5 5 22.5 5.5 C22.5 10 19 13 14 13Z" />
      <path d="M8.5 24 H19.5" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 28 28" {...stroke}>
      <circle cx="14" cy="14" r="3.6" />
      <path d="M14 4.5 V7.5 M14 20.5 V23.5 M4.5 14 H7.5 M20.5 14 H23.5 M7.3 7.3 L9.4 9.4 M18.6 18.6 L20.7 20.7 M7.3 20.7 L9.4 18.6 M18.6 9.4 L20.7 7.3" />
    </svg>
  ),
};

const ITEMS: Array<{ key: NavKey; label: string }> = [
  { key: 'home', label: 'Home' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'notes', label: 'Notes' },
  { key: 'habits', label: 'Habits' },
  { key: 'settings', label: 'Settings' },
];

export function Sidebar({ active, onSelect }: { active: NavKey; onSelect: (k: NavKey) => void }) {
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // close the layout menu on outside click / Esc
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  return (
    <nav className={cx(s.sidebar, menu && s.raised)} aria-label="Navigasi utama">
      <WashiTape color="sky" width={78} style={{ top: -14, left: 9, transform: 'rotate(-4deg)' }} />
      <div className={s.logo}>
        <span className={s.logoMark}>cozy</span>
        <svg viewBox="0 0 20 18" className={s.heart} aria-hidden>
          <path d="M10 16 C10 16 2 11 2 6 A4 4 0 0 1 10 4.5 A4 4 0 0 1 18 6 C18 11 10 16 10 16Z" fill="#F28C45" />
        </svg>
      </div>
      <ul className={s.list}>
        {ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <li key={item.key}>
              <motion.button
                type="button"
                className={cx(s.item, isActive && s.active)}
                onClick={() => onSelect(item.key)}
                aria-current={isActive ? 'page' : undefined}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.92 }}
              >
                {isActive && (
                  <motion.span layoutId="nav-pill" className={s.pill} transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
                )}
                <span className={s.icon}>{ICONS[item.key]}</span>
                <span className={s.label}>{item.label}</span>
              </motion.button>
            </li>
          );
        })}
      </ul>
      <div className={s.layoutWrap} ref={menuRef}>
        <motion.button
          type="button"
          className={cx(s.layoutBtn, menu && s.layoutOn)}
          onClick={() => setMenu((m) => !m)}
          aria-expanded={menu}
          aria-label="Tata letak"
          whileTap={{ scale: 0.92 }}
        >
          <svg viewBox="0 0 28 28" {...stroke}>
            <rect x="4.5" y="4.5" width="8" height="10" rx="2" />
            <rect x="15.5" y="4.5" width="8" height="6" rx="2" />
            <rect x="4.5" y="17.5" width="8" height="6" rx="2" />
            <rect x="15.5" y="13.5" width="8" height="10" rx="2" />
          </svg>
          <span className={s.label}>Layout</span>
        </motion.button>
        <AnimatePresence>
          {menu && (
            <motion.div
              className={s.menu}
              role="menu"
              initial={{ opacity: 0, x: -10, rotate: -2 }}
              animate={{ opacity: 1, x: 0, rotate: -1 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            >
              <WashiTape color="pink" width={80} style={{ top: -13, left: 24, transform: 'rotate(-5deg)' }} />
              <h3 className={s.menuTitle}>Tata letak</h3>
              <LayoutActions onDone={() => setMenu(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
}
