import { AnimatePresence, motion } from 'framer-motion';
import { usePersistentState } from '../../lib/storage';
import { Widget } from '../Widget/Widget';
import { PaperClip, WashiTape } from '../ornaments/Ornaments';
import s from './QuoteCard.module.css';

export const QUOTES = [
  'pelan-pelan saja, yang penting jalan terus.',
  'istirahat juga bagian dari produktif.',
  'satu langkah kecil hari ini tetap berarti.',
  'kamu tidak harus sempurna untuk mulai.',
  'cukup lakukan yang terbaik versimu hari ini.',
  'tarik napas dulu, lalu kerjakan satu hal.',
];

export const useQuoteIndex = () => usePersistentState('cozy.quote', 0);

export function QuoteCard() {
  const [index, setIndex] = useQuoteIndex();
  const i = index % QUOTES.length;

  return (
    <Widget id="quote" rotate={-4} z={3} className={s.card} label="Kutipan — klik untuk kutipan lain" onActivate={() => setIndex((n) => (n + 1) % QUOTES.length)}>
      <WashiTape color="yellow" width={92} style={{ top: -14, left: 60, transform: 'rotate(-7deg)' }} />
      <PaperClip style={{ right: 14, top: -22, transform: 'rotate(6deg)' }} color="#76543A" />
      <div className={s.inner} title="Klik untuk kutipan lain">
        <svg className={s.flower} viewBox="0 0 120 120" aria-hidden>
          <path d="M60 116 C58 96 62 80 60 62" stroke="#7F9C76" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M60 96 C76 84 90 88 96 94 C84 106 70 106 60 96Z" fill="#AFC4A5" />
          <path d="M60 82 C44 72 30 74 24 80 C36 92 50 92 60 82Z" fill="#95AF8A" />
          {Array.from({ length: 12 }, (_, k) => (
            <ellipse key={k} cx="60" cy="22" rx="8" ry="19" fill="#FFFFFF" stroke="#F2B5B5" strokeWidth="1.5" transform={`rotate(${k * 30} 60 42)`} />
          ))}
          <circle cx="60" cy="42" r="12" fill="#F2C94C" />
          <circle cx="56" cy="38" r="4" fill="#FFF4DC" />
        </svg>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={i}
            className={s.quote}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {QUOTES[i]}
          </motion.p>
        </AnimatePresence>
      </div>
      <span className={s.hint}>klik untuk kutipan lain</span>
    </Widget>
  );
}
