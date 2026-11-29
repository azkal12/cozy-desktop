import { getStored, setStored } from '../lib/storage';
import { SCENES } from '../state/scene';
import { THEMES } from '../state/theme';

/**
 * Theme and ambience can also be picked in Lively's Customise panel. They are the
 * app's own settings (shared with the window), so Lively acts as a remote control:
 *  - index 0 = "ikuti aplikasi" → never touches the app's setting;
 *  - another choice is applied only when it *changed* in Lively. Lively re-sends its
 *    stored values on every start, and those must not undo changes made in the app.
 */
const LAST = 'cozy.wallpaper.lively';

export function connectLivelyProps(p: { theme?: number; ambience?: number }) {
  const last = getStored<{ theme?: number; ambience?: number }>(LAST) ?? {};
  const next = { ...last };
  if (typeof p.theme === 'number' && p.theme !== last.theme) {
    next.theme = p.theme;
    const t = THEMES[p.theme - 1];
    if (t) setStored('cozy.theme', t.key);
  }
  if (typeof p.ambience === 'number' && p.ambience !== last.ambience) {
    next.ambience = p.ambience;
    const sc = SCENES[p.ambience - 1];
    if (sc) setStored('cozy.scene', sc.key);
  }
  if (next.theme !== last.theme || next.ambience !== last.ambience) setStored(LAST, next);
}
