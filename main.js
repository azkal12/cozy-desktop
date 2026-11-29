// Cozy Desktop — Electron main process.
// Loads the built React app (dist/index.html). Flags:
//   --dev                 load the Vite dev server (http://localhost:5173) instead
//   --capture=<file.png>  render, save a screenshot and quit (visual checks; throw-away profile)
//   --size=WIDTHxHEIGHT   window size for --capture
//   --seed=<file.json>    capture only: { "cozy.key": value, ... } loaded into the fresh database
//   --open=<panel>        open a panel on start
//   --user-data=<dir>     use another profile folder (tests; keeps the real data untouched)
//   --metrics-log=<file>  write start-up timings + CPU/RAM samples (performance checks)
//   --autostart           passed by Windows sign-in when "start with Windows" is on

const T0 = Date.now();
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { openDatabase, snapshotStore, writeAtomic } = require('./electron/db');
const { createDesktop } = require('./electron/desktop');
const { createBridge } = require('./electron/bridge');
const wallpaperKit = require('./electron/wallpaper');

const argValue = (name) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};

const isDev = process.argv.includes('--dev');
const autostart = process.argv.includes('--autostart');
const openPanel = argValue('open');
const capturePath = argValue('capture');
const seedPath = argValue('seed');
const customProfile = argValue('user-data');
const metricsLog = argValue('metrics-log');
// automated tests only: export/import use this file instead of the native file dialog
const e2eFile = customProfile && process.env.COZY_E2E_FILE ? path.resolve(process.env.COZY_E2E_FILE) : null;

// One data folder for every way of starting the app (dev launcher, installed app,
// portable exe): %APPDATA%\cozy-desktop. Captures and tests use their own folders.
if (capturePath) {
  const tmpProfile = path.join(os.tmpdir(), 'cozy-desktop-capture');
  fs.rmSync(tmpProfile, { recursive: true, force: true });
  app.setPath('userData', tmpProfile);
} else if (customProfile) {
  app.setPath('userData', path.resolve(customProfile));
} else {
  app.setPath('userData', path.join(app.getPath('appData'), 'cozy-desktop'));
}
// performance runs and automated tests: keep rendering even when other windows cover
// this one (numbers/UI behave as for a visible board, without forcing it on top)
if (metricsLog || (customProfile && process.env.COZY_TEST === '1')) {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
}
const [capW, capH] = (argValue('size') || '1600x900').split('x').map(Number);
const distIndex = path.join(__dirname, 'dist', 'index.html');
const ICON = path.join(__dirname, 'assets', 'icon.png');
const TRAY_ICON = path.join(__dirname, 'assets', 'tray.png');

// title bar colours per board theme (the page asks for changes later)
const TITLE_BAR = {
  mustard: ['#E6B43C', '#76543A'],
  pink: ['#E9A9A6', '#7A4646'],
  sage: ['#A6BC92', '#43573A'],
  vanilla: ['#ECD7AC', '#76543A'],
  orange: ['#EC9853', '#6E3E1C'],
};

let db = null;
let snaps = null;
let desktop = null;
let bridge = null;
const win = () => desktop && desktop.win;

/* ------------------------------------------------------------------ single instance */
// Two windows writing the same database could overwrite each other's changes.
if (!capturePath && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => desktop && desktop.showWindow());
  app.whenReady().then(start);
}

/* ------------------------------------------------------------------ metrics (optional) */
const marks = { main: 0 };
const mark = (name) => {
  marks[name] = Date.now() - T0;
};
function startMetrics() {
  if (!metricsLog) return;
  const out = path.resolve(metricsLog);
  const sample = () => {
    const procs = app.getAppMetrics();
    const row = {
      t: Date.now() - T0,
      marks,
      focused: !!win() && win().isFocused(),
      visible: !!win() && win().isVisible(),
      cpu: +procs.reduce((a, p) => a + p.cpu.percentCPUUsage, 0).toFixed(2),
      memMB: Math.round(procs.reduce((a, p) => a + p.memory.workingSetSize, 0) / 1024),
      procs: procs.map((p) => ({ type: p.type, cpu: +p.cpu.percentCPUUsage.toFixed(2), memMB: Math.round(p.memory.workingSetSize / 1024) })),
    };
    fs.appendFileSync(out, JSON.stringify(row) + '\n');
  };
  setInterval(sample, 2000);
}

function start() {
  mark('ready');
  const dir = app.getPath('userData');
  try {
    db = openDatabase(dir);
    snaps = snapshotStore(dir);
  } catch (err) {
    dialog.showErrorBox('Cozy Desktop', `Penyimpanan data tidak bisa dibuka.\n\n${err.message}`);
    app.quit();
    return;
  }

  if (capturePath && seedPath) {
    const seed = JSON.parse(fs.readFileSync(path.resolve(seedPath), 'utf8'));
    const data = {};
    for (const k of Object.keys(seed)) data[k] = JSON.stringify(seed[k]);
    db.replaceAll(data);
    db.setMeta('imported_local_storage', '1');
  }

  bridge = createBridge({
    db,
    userData: dir,
    // a wallpaper changed data → show it in the app window too
    onChange: (changes) => win() && !win().isDestroyed() && win().webContents.send('db:external', changes),
    // a wallpaper folder asks for access → ask the user in the app
    onPairRequest: (req) => {
      desktop.showWindow();
      setTimeout(() => win() && win().webContents.send('wallpaper:pair', req), win() ? 0 : 2500);
    },
    onShowApp: () => desktop.showWindow(),
    findWallpaperFolders: () => wallpaperKit.findCozyFoldersInLively(),
  });
  desktop = createDesktop({
    db,
    userData: dir,
    iconPath: ICON,
    trayIconPath: TRAY_ICON,
    reopen: () => createWindow(),
    onPrefs: (p) => syncBridge(p),
  });
  registerIpc();
  syncBridge(desktop.prefs());
  // started by Windows with "start in tray": run as a quiet companion, no window at all
  if (autostart && desktop.prefs().startInTray && desktop.wantsTray()) desktop.ensureTray();
  else createWindow();
  startMetrics();
}

/** Run the wallpaper bridge exactly when the user switched wallpaper mode on. */
function syncBridge(prefs) {
  if (!bridge || capturePath) return;
  if (prefs.wallpaperBridge) bridge.start().then((st) => win() && win().webContents.send('wallpaper:status', st));
  else bridge.stop();
}

function themeColors() {
  try {
    const raw = db.get('cozy.theme');
    const key = raw ? JSON.parse(raw) : 'mustard';
    return TITLE_BAR[key] || TITLE_BAR.mustard;
  } catch {
    return TITLE_BAR.mustard;
  }
}

function createWindow() {
  const [bar, symbol] = themeColors();
  const w = desktop.create({
    titleBar: bar,
    symbol,
    autostart,
    captureSize: capturePath ? [capW, capH] : null,
    webPreferences: {
      preload: path.join(__dirname, 'electron', 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false, // no spell-check dictionaries to download or load
    },
  });
  w.webContents.once('did-finish-load', () => mark('loaded'));
  w.once('ready-to-show', () => mark('shown'));

  // links never open inside the app window
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:') && !url.startsWith('http://localhost:5173')) e.preventDefault();
  });
  w.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit') return;
    console.error('[renderer gone]', details.reason);
    if (w.isDestroyed()) return;
    const res = dialog.showMessageBoxSync(w, {
      type: 'error',
      title: 'Cozy Desktop',
      message: 'Tampilan aplikasi berhenti tiba-tiba.',
      detail: 'Data yang sudah tersimpan aman. Muat ulang tampilan?',
      buttons: ['Muat ulang', 'Tutup'],
    });
    if (res === 0) w.reload();
    else app.quit();
  });

  if (isDev) {
    w.loadURL('http://localhost:5173');
  } else if (fs.existsSync(distIndex)) {
    w.loadFile(distIndex, openPanel ? { hash: `open=${openPanel}` } : undefined);
  } else {
    dialog.showErrorBox('Cozy Desktop', 'Build belum ada. Jalankan "npm run build" terlebih dahulu.');
    app.quit();
    return;
  }

  if (capturePath) {
    w.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 2200)); // let fonts + entrance animations settle
      const image = await w.webContents.capturePage();
      const out = path.resolve(capturePath);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, image.toPNG());
      console.log(`Saved ${out}`);
      app.quit();
    });
  }
}

/* ------------------------------------------------------------------ IPC */
function registerIpc() {
  const safe = (fn) => async (_e, ...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error('[ipc]', err);
      return { error: err.message || String(err) };
    }
  };
  const safeSync = (fn) => (e, ...args) => {
    try {
      e.returnValue = fn(...args);
    } catch (err) {
      console.error('[ipc]', err);
      e.returnValue = { error: err.message || String(err) };
    }
  };

  ipcMain.on(
    'db:load',
    safeSync(() => ({ ...db.loadAll(), file: db.file, recovered: db.recovered })),
  );
  const applyAndShare = (changes) => {
    const out = db.apply(changes);
    bridge && bridge.broadcast({ set: changes.set || {}, del: changes.del || [] });
    return out;
  };
  ipcMain.on('db:applySync', safeSync(applyAndShare));
  ipcMain.handle('db:apply', safe(applyAndShare));
  ipcMain.handle(
    'db:replaceAll',
    safe((data) => {
      const out = db.replaceAll(data);
      bridge && bridge.broadcast({ type: 'reload', set: {}, del: [] });
      return out;
    }),
  );
  ipcMain.handle('db:setMeta', safe((key, value) => (db.setMeta(key, value), { ok: true })));

  ipcMain.handle('snap:list', safe(() => ({ items: snaps.list(), folder: snaps.folder })));
  ipcMain.handle('snap:hasToday', safe((kind) => ({ has: snaps.hasToday(kind) })));
  ipcMain.handle('snap:write', safe((kind, text) => ({ name: snaps.write(kind, text) })));
  ipcMain.handle('snap:read', safe((name) => ({ text: snaps.read(name) })));
  ipcMain.handle('snap:openFolder', safe(async () => ({ ok: (await shell.openPath(snaps.folder)) === '' })));

  ipcMain.handle(
    'backup:export',
    safe(async (text, suggestedName) => {
      JSON.parse(text);
      const name = /^[\w .()-]{1,80}\.json$/.test(suggestedName) ? suggestedName : 'cozy-backup.json';
      if (e2eFile) {
        writeAtomic(e2eFile, text);
        return { path: e2eFile };
      }
      const res = await dialog.showSaveDialog(win(), {
        title: 'Simpan backup Cozy Desktop',
        defaultPath: path.join(app.getPath('documents'), name),
        filters: [{ name: 'Backup Cozy Desktop', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePath) return { canceled: true };
      writeAtomic(res.filePath, text);
      return { path: res.filePath };
    }),
  );

  ipcMain.handle(
    'backup:pick',
    safe(async () => {
      if (e2eFile) return { name: path.basename(e2eFile), text: fs.readFileSync(e2eFile, 'utf8') };
      const res = await dialog.showOpenDialog(win(), {
        title: 'Pilih file backup Cozy Desktop',
        defaultPath: app.getPath('documents'),
        filters: [{ name: 'Backup Cozy Desktop', extensions: ['json'] }],
        properties: ['openFile'],
      });
      if (res.canceled || !res.filePaths[0]) return { canceled: true };
      const file = res.filePaths[0];
      const size = fs.statSync(file).size;
      if (size > 20 * 1024 * 1024) return { error: 'File terlalu besar untuk sebuah backup (lebih dari 20 MB).' };
      return { name: path.basename(file), text: fs.readFileSync(file, 'utf8') };
    }),
  );

  // "Start with Windows" — only ever changed by the user's own switch in Settings.
  // Unpackaged, the login item must launch electron.exe with this folder.
  const loginOpts = () =>
    app.isPackaged
      ? { path: process.execPath, args: ['--autostart'] }
      : { path: process.execPath, args: [path.resolve(__dirname), '--autostart'] };
  ipcMain.handle(
    'app:getStartup',
    safe(() => ({ supported: process.platform === 'win32' || process.platform === 'darwin', on: app.getLoginItemSettings(loginOpts()).openAtLogin })),
  );
  ipcMain.handle(
    'app:setStartup',
    safe((on) => {
      app.setLoginItemSettings({ openAtLogin: !!on, ...loginOpts() });
      return { on: app.getLoginItemSettings(loginOpts()).openAtLogin };
    }),
  );
  ipcMain.handle(
    'app:titleBar',
    safe((color, symbol) => {
      const ok = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
      const w = win();
      if (w && ok(color) && ok(symbol)) {
        w.setTitleBarOverlay({ color, symbolColor: symbol, height: 34 });
        w.setBackgroundColor(color);
      }
      return { ok: true };
    }),
  );
  ipcMain.handle('app:info', safe(() => ({ version: app.getVersion(), packaged: app.isPackaged, userData: app.getPath('userData'), electron: process.versions.electron })));

  ipcMain.handle('desktop:get', safe(() => desktop.state()));
  ipcMain.handle('desktop:set', safe((patch) => desktop.setPrefs(patch || {})));
  ipcMain.handle('desktop:fullscreen', safe((on) => desktop.setFullscreen(on)));
  ipcMain.handle('desktop:resetWindow', safe(() => desktop.resetWindow()));

  // ---- wallpaper mode (Lively) ----
  ipcMain.handle('wallpaper:status', safe(() => ({ ...bridge.status(), enabled: desktop.prefs().wallpaperBridge, lively: wallpaperKit.findLively(), folder: wallpaperKit.defaultFolder(app) })));
  ipcMain.handle('wallpaper:pair', safe((id, approve) => ({ ok: bridge.resolvePair(id, !!approve) })));
  ipcMain.handle(
    'wallpaper:prepare',
    safe(() => wallpaperKit.prepare({ app, sourceDir: path.join(__dirname, 'dist-wallpaper'), bridge })),
  );
  ipcMain.handle('wallpaper:applyLively', safe((folder) => wallpaperKit.applyInLively(folder || wallpaperKit.defaultFolder(app))));
  ipcMain.handle('wallpaper:openFolder', safe(async (folder) => ({ ok: (await shell.openPath(folder || wallpaperKit.defaultFolder(app))) === '' })));

  // automated tests only (test profile + COZY_TEST=1): read/set window bounds, minimise
  if (customProfile && process.env.COZY_TEST === '1') {
    ipcMain.handle(
      'test:window',
      safe((op) => {
        const w = win();
        if (op && op.state === 'minimized') w.minimize();
        else if (op && op.close) setTimeout(() => w.close(), 50); // same as clicking the × button
        else if (op && op.bounds) {
          if (w.isMinimized()) w.restore();
          w.setBounds(op.bounds);
        }
        return { ...w.getBounds(), minimized: w.isMinimized() };
      }),
    );
  }
}

// Windows needs an app id for desktop notifications (Pomodoro "sesi selesai").
if (process.platform === 'win32') app.setAppUserModelId('com.cozydesktop.app');

// closing the window keeps the app in the tray when the user chose that (or wallpaper mode)
app.on('window-all-closed', () => {
  if (desktop && desktop.keepsRunning()) return;
  app.quit();
});
app.on('will-quit', () => {
  if (bridge) bridge.stop();
  if (db) db.close();
});
