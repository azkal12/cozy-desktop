import { motion } from 'framer-motion';
import { cx } from '../../lib/cx';
import { SPOTS, useCat } from '../../state/cat';
import { Modal } from '../Modal/Modal';
import { FishIcon, PawIcon, YarnIcon } from './Companion';
import { COATS, CatSprite, type Coat } from './CatSprite';
import s from './CatPanel.module.css';

const BARS = [
  { key: 'fullness', label: 'Kenyang', color: '#F28C45', low: 'agak lapar', high: 'kenyang' },
  { key: 'happiness', label: 'Senang', color: '#E68A9A', low: 'ingin ditemani', high: 'bahagia' },
  { key: 'energy', label: 'Energi', color: '#6FA9BE', low: 'mengantuk', high: 'bersemangat' },
] as const;

export function CatPanel({ onClose }: { onClose: () => void }) {
  const { profile, setProfile, stats, feed, play, pet, mood, view } = useCat();

  return (
    <Modal title={`Kucingku, ${profile.name}`} onClose={onClose} width={680} tape="pink" accent="var(--orange)">
      <div className={s.top}>
        <div className={s.portrait}>
          <CatSprite pose={view.pose === 'walk' ? 'sit' : view.pose} coat={profile.coat} />
        </div>
        <div className={s.info}>
          <label className={s.nameRow}>
            <span>nama</span>
            <input value={profile.name} maxLength={12} onChange={(e) => setProfile({ name: e.target.value })} onBlur={(e) => !e.target.value.trim() && setProfile({ name: 'Mochi' })} />
          </label>
          <p className={s.mood}>
            sedang <b>{mood}</b>
          </p>
          {BARS.map((b) => {
            const v = stats[b.key];
            return (
              <div key={b.key} className={s.bar}>
                <span className={s.barLabel}>{b.label}</span>
                <span className={s.track}>
                  <motion.i style={{ background: b.color }} animate={{ width: `${v}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
                </span>
                <span className={s.barValue}>{v < 40 ? b.low : b.high}</span>
              </div>
            );
          })}
          <div className={s.actions}>
            <button type="button" onClick={feed}>
              <FishIcon /> beri makan
            </button>
            <button type="button" onClick={play}>
              <YarnIcon /> ajak main
            </button>
            <button type="button" onClick={pet}>
              <PawIcon /> elus
            </button>
          </div>
        </div>
      </div>

      <section className={s.section}>
        <h3>tempat istirahat</h3>
        <div className={s.chips}>
          {SPOTS.map((sp) => (
            <button key={sp.key} type="button" className={cx(s.chip, profile.spot === sp.key && s.chipOn)} onClick={() => setProfile({ spot: sp.key })}>
              {sp.label}
            </button>
          ))}
        </div>
      </section>

      <section className={s.section}>
        <h3>warna bulu</h3>
        <div className={s.coats}>
          {(Object.keys(COATS) as Coat[]).map((k) => (
            <button key={k} type="button" className={cx(s.coat, profile.coat === k && s.coatOn)} onClick={() => setProfile({ coat: k })} aria-label={COATS[k].label}>
              <CatSprite pose="sit" coat={k} className={s.coatSprite} />
              <span>{COATS[k].label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={s.section}>
        <label className={s.toggle}>
          <input type="checkbox" checked={profile.wander} onChange={(e) => setProfile({ wander: e.target.checked })} />
          <span className={s.switch} />
          biarkan {profile.name} jalan-jalan sendiri di papan
        </label>
        <p className={s.note}>
          Status berubah pelan-pelan seiring waktu. {profile.name} tidak akan sakit, kabur, atau marah walau kamu lama tidak membuka aplikasi —
          paling-paling sedikit lapar dan senang sekali saat kamu kembali.
        </p>
      </section>
    </Modal>
  );
}
