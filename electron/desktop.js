// Cozy Desktop — window behaviour (main process): window state restore, fullscreen,
// always-on-top, tray, start with Windows. Every option is off until the user turns
// it on in Settings → Jendela.

const { app, BrowserWindow, Menu, Tray, nativeImage, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { writeAtomic } = require('./db');

const DEFAULT_SIZE = { width: 1600, height: 900 };
const MIN_SIZE = { width: 1024, height: 600 };
const DEFAULT_PREFS = { alwaysOnTop: false, minimizeToTray: false, closeToTray: false, startInTray: false, wallpaperBridge: false };

function createDesktop({ db, userData, iconPath, trayIconPath, reopen, onPrefs }) {
  const stateFile = path.join(userData, 'window-state.json');
  let win = null;
  let tray = null;
  let quitting = false;
  let toldAboutTray = false;

  /* ------------------------------------------------------------ prefs (machine-specific, in db meta) */
  const readPrefs = () => {
    try {
      return { ...DEFAULT_PREFS, ...JSON.parse(db.getMeta('desktop') || '{}') };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  };
  let prefs = readPrefs();

  /* ------------------------------------------------------------ window state */
  const readState = () => {
    try {
      const s = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (![s.x, s.y, s.width, s.height].every(Number.isFinite)) return null;
      // only restore onto a screen that still exists (monitor unplugged → default)
      const visible = screen.getAllDisplays().some((d) => {
        const a = d.workArea;
        return s.x + 80 < a.x + a.width && s.x + s.width - 80 > a.x && s.y + 40 < a.y + a.height && s.y >= a.y - 20;
      });
      if (!visible) return null;
      return {
        x: Math.round(s.x),
        y: Math.round(s.y),
        width: Math.max(MIN_SIZE.width, Math.round(s.width)),
        height: Math.max(MIN_SIZE.height, Math.round(s.height)),
        maximized: !!s.maximized,
        fullscreen: !!s.fullscreen,
      };
    } catch {
      return null;
    }
  };

  let saveTimer = null;
  const saveState = () => {
    if (!win || win.isDestroyed()) return;
    const b = win.getNormalBounds();
    const state = { ...b, maximized: win.isMaximized(), fullscreen: win.isFullScreen() };
    try {
      writeAtomic(stateFile, JSON.stringify(state));
    } catch (err) {
      console.error('[window-state]', err.message);
    }
  };
  const saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveState, 600);
  };

  /* ------------------------------------------------------------ renderer updates */
  const snapshot = () => ({
    prefs,
    fullscreen: !!win && win.isFullScreen(),
    maximized: !!win && win.isMaximized(),
    onTop: !!win && win.isAlwaysOnTop(),
    visible: !!win && win.isVisible(),
    minimized: !!win && win.isMinimized(),
    tray: !!tray,
  });
  const broadcast = () => {
    if (win && !win.isDestroyed()) win.webContents.send('desktop:state', snapshot());
  };

  /* ------------------------------------------------------------ tray */
  // the wallpaper bridge needs the app alive in the background → always offer the tray then
const wantsTray = () => prefs.minimizeToTray || prefs.closeToTray || prefs.startInTray || prefs.wallpaperBridge;
  const keepsRunning = () => !!tray && (prefs.closeToTray || prefs.wallpaperBridge);

  const showWindow = () => {
    if (!win) {
      reopen && reopen(); // the window was closed to the tray: build it again
      return;
    }
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };

  const trayMenu = () =>
    Menu.buildFromTemplate([
      { label: 'Buka Cozy Desktop', click: showWindow },
      { type: 'separator' },
      { label: 'Selalu di atas', type: 'checkbox', checked: prefs.alwaysOnTop, click: (i) => setPrefs({ alwaysOnTop: i.checked }) },
      { type: 'separator' },
      {
        label: 'Keluar',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]);

  const syncTray = () => {
    if (wantsTray() && !tray) {
      const img = nativeImage.createFromPath(trayIconPath);
      tray = new Tray(img.isEmpty() ? nativeImage.createFromPath(iconPath) : img);
      tray.setToolTip('Cozy Desktop');
      tray.on('click', showWindow);
    }
    if (!wantsTray() && tray) {
      tray.destroy();
      tray = null;
      if (!win || !win.isVisible()) showWindow(); // never leave the app unreachable
    }
    if (tray) tray.setContextMenu(trayMenu());
  };

  function setPrefs(patch) {
    const clean = {};
    for (const k of Object.keys(DEFAULT_PREFS)) if (typeof patch[k] === 'boolean') clean[k] = patch[k];
    prefs = { ...prefs, ...clean };
    db.setMeta('desktop', JSON.stringify(prefs));
    if (win) win.setAlwaysOnTop(prefs.alwaysOnTop);
    syncTray();
    onPrefs && onPrefs(prefs);
    broadcast();
    return snapshot();
  }

  /* ------------------------------------------------------------ the window */
  function create({ titleBar, symbol, webPreferences, captureSize, autostart }) {
    const state = captureSize ? null : readState();
    win = new BrowserWindow({
      width: captureSize ? captureSize[0] : state?.width ?? DEFAULT_SIZE.width,
      height: captureSize ? captureSize[1] : state?.height ?? DEFAULT_SIZE.height,
      ...(state ? { x: state.x, y: state.y } : {}),
      minWidth: MIN_SIZE.width,
      minHeight: MIN_SIZE.height,
      useContentSize: !state,
      title: 'Cozy Desktop',
      icon: iconPath,
      backgroundColor: titleBar,
      show: false,
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: titleBar, symbolColor: symbol, height: 34 },
      alwaysOnTop: !captureSize && prefs.alwaysOnTop,
      webPreferences,
    });

    if (!captureSize) {
      win.once('ready-to-show', () => {
        if (state?.maximized) win.maximize();
        if (state?.fullscreen) win.setFullScreen(true);
        // started by Windows at sign-in with "start in tray": stay quietly in the tray
        if (autostart && prefs.startInTray && tray) return;
        win.show();
      });
      for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) win.on(ev, saveSoon);
      // tell the page when it is out of sight, so it can pause its animations
      for (const ev of ['minimize', 'restore', 'hide', 'show']) win.on(ev, () => setTimeout(broadcast, 0));
      win.on('enter-full-screen', () => (saveSoon(), broadcast()));
      win.on('leave-full-screen', () => (saveSoon(), broadcast()));

      win.on('minimize', (e) => {
        if (prefs.minimizeToTray && tray) {
          e.preventDefault();
          win.hide();
        }
      });
      win.on('close', (e) => {
        saveState();
        if (!quitting && keepsRunning()) {
          // the window really closes (frees its memory); the app keeps running in the
          // tray — the database and the wallpaper bridge stay available
          if (!toldAboutTray) {
            toldAboutTray = true;
            tray.displayBalloon({ title: 'Cozy Desktop masih berjalan', content: 'Klik ikon di tray untuk membuka lagi. Pilih "Keluar" untuk menutup sepenuhnya.', iconType: 'info' });
          }
        }
      });

      // F11 toggles fullscreen, like most Windows apps
      win.webContents.on('before-input-event', (e, input) => {
        if (input.type === 'keyDown' && input.key === 'F11' && !input.alt && !input.control) {
          e.preventDefault();
          win.setFullScreen(!win.isFullScreen());
        }
      });
    }
    win.on('closed', () => (win = null));
    syncTray();
    return win;
  }

  app.on('before-quit', () => {
    quitting = true;
    saveState();
  });

  return {
    create,
    keepsRunning: () => !quitting && keepsRunning(),
    ensureTray: syncTray,
    wantsTray,
    prefs: () => prefs,
    get win() {
      return win;
    },
    showWindow,
    state: snapshot,
    setPrefs,
    setFullscreen(on) {
      if (win) win.setFullScreen(!!on);
      else return snapshot();
      return snapshot();
    },
    resetWindow() {
      if (!win) return snapshot();
      if (win.isFullScreen()) win.setFullScreen(false);
      if (win.isMaximized()) win.unmaximize();
      const area = screen.getDisplayMatching(win.getBounds()).workArea;
      const w = Math.min(DEFAULT_SIZE.width, area.width);
      const h = Math.min(DEFAULT_SIZE.height + 34, area.height);
      win.setBounds({ x: area.x + Math.round((area.width - w) / 2), y: area.y + Math.round((area.height - h) / 2), width: w, height: h });
      saveSoon();
      return snapshot();
    },
  };
}

module.exports = { createDesktop, DEFAULT_PREFS };
