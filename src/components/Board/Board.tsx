import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { useScene } from '../../state/scene';
import { isWallpaper } from '../../lib/storage';
import { useWallpaperOptions } from '../../wallpaper/options';
import s from './Board.module.css';

/** The whole composition is designed on a 1920×1080 canvas and scaled to fit. */
export const CANVAS_W = 1920;
export const CANVAS_H = 1080;

const ScaleContext = createContext(1);
export const useBoardScale = () => useContext(ScaleContext);

export function Board({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const [scene] = useScene();

  const wallpaper = isWallpaper();
  const { bottomInset } = useWallpaperOptions();
  // as a wallpaper the taskbar covers the bottom of the screen: keep the board above it
  const inset = wallpaper ? bottomInset : 0;

  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / CANVAS_W, (window.innerHeight - inset) / CANVAS_H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [inset]);

  return (
    <div className={s.viewport}>
      <div
        className={s.canvas}
        style={{ width: CANVAS_W, height: CANVAS_H, top: `calc(50% - ${inset / 2}px)`, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <ScaleContext.Provider value={scale}>{children}</ScaleContext.Provider>
      </div>
      {/* panels render here (outside the scaled canvas) so their dimmed backdrop
          is exactly window-sized instead of a huge layer inside the canvas */}
      <div id="modal-root" className={s.modalRoot} />
      <div className={s.light} />
      {/* ambience tint follows the window scene */}
      <div className={cx(s.ambience, s[scene])} />
      <div className={s.grain} />
      {/* the window has no classic title bar: this strip along the top edge moves the
          window (drag) and maximises it (double-click), like a normal title bar */}
      {!wallpaper && <div className={s.dragStrip} title="Geser untuk memindahkan jendela · klik ganda untuk memperbesar" />}
    </div>
  );
}
