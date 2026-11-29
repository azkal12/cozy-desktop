import { usePersistentState } from '../lib/storage';

export type SceneKey = 'pagi' | 'mendung' | 'senja' | 'hujan' | 'malam';

/** Ambience modes. Each one changes the window view, the board lighting and the
 *  (optional, off by default) ambient sound. Keys are kept from earlier phases. */
export const SCENES: Array<{ key: SceneKey; label: string; en: string; hint: string }> = [
  { key: 'pagi', label: 'pagi cerah', en: 'Sunny Morning', hint: 'langit biru, cahaya segar, kicau burung' },
  { key: 'mendung', label: 'siang berawan', en: 'Cloudy Afternoon', hint: 'awan teduh, cahaya lembut, angin pelan' },
  { key: 'senja', label: 'senja keemasan', en: 'Golden Sunset', hint: 'matahari terbenam, cahaya hangat, debur ombak' },
  { key: 'hujan', label: 'petang hujan', en: 'Rainy Evening', hint: 'hujan turun, cahaya sejuk, rintik hujan' },
  { key: 'malam', label: 'malam hangat', en: 'Cozy Night', hint: 'bintang & bulan, lampu temaram, suara jangkrik' },
];

/** Current window ambience — also lights/tints the whole board (see Board). */
export const useScene = () => usePersistentState<SceneKey>('cozy.scene', 'senja');
