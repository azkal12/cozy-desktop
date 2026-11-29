// Cozy Desktop — prepares the Lively wallpaper folder and installs it into Lively
// (main process). The folder gets the wallpaper build plus a private bridge-config.js,
// so it reaches this app's data without any pairing step, and a .zip for Lively.
//
// Installing into Lively: Lively's command line (setwp) is not processed by the
// Microsoft Store build, so we use what Lively itself uses to restore wallpapers at
// start-up: the wallpaper goes into Lively's library and WallpaperLayout.json, then
// Lively is restarted. Only done when the user clicks the button.

const fs = require('fs');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');

const STORE_PFN = '12030rocksdanister.LivelyWallpaper_97hta09mmv6hy';
const LOCAL = process.env.LOCALAPPDATA || '';

// tests write somewhere else than the user's Documents folder
const testDir = () => (process.env.COZY_TEST === '1' && process.env.COZY_WALLPAPER_DIR ? path.resolve(process.env.COZY_WALLPAPER_DIR) : null);
const defaultFolder = (app) => testDir() || path.join(app.getPath('documents'), 'Cozy Desktop Wallpaper');

/** Copy a directory recursively (works from inside app.asar, unlike fs.cpSync). */
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    const a = path.join(from, name);
    const b = path.join(to, name);
    if (fs.statSync(a).isDirectory()) copyDir(a, b);
    else fs.writeFileSync(b, fs.readFileSync(a));
  }
}

function prepare({ app, sourceDir, bridge }) {
  if (!fs.existsSync(path.join(sourceDir, 'index.html'))) throw new Error('Build wallpaper tidak ditemukan di aplikasi.');
  const folder = defaultFolder(app);
  copyDir(sourceDir, folder);
  bridge.writeConfig(folder);
  // zip for "drag into Lively" (Windows 10+ ships tar.exe, which writes .zip)
  const zip = testDir() ? `${folder}.zip` : path.join(app.getPath('documents'), 'Cozy-Desktop-Wallpaper.zip');
  fs.rmSync(zip, { force: true });
  const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-c', '-f', zip, ...fs.readdirSync(folder)], { cwd: folder, windowsHide: true, shell: false });
  return { folder, zip };
}

/* ------------------------------------------------------------------ finding Lively */
const INSTALLER_EXE = [path.join(LOCAL, 'Programs', 'Lively Wallpaper', 'Lively.exe'), path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Lively Wallpaper', 'Lively.exe')];
const VIRTUAL_BASE = path.join(LOCAL, 'Lively Wallpaper'); // how Lively names its data folder
const STORE_BASE = path.join(LOCAL, 'Packages', STORE_PFN, 'LocalCache', 'Local', 'Lively Wallpaper'); // where the Store build really keeps it

/** { kind: 'store' | 'installer', base, exe? } or null */
function findLively() {
  if (fs.existsSync(path.join(LOCAL, 'Packages', STORE_PFN))) return { kind: 'store', base: STORE_BASE };
  const exe = INSTALLER_EXE.find((p) => fs.existsSync(p));
  if (exe) return { kind: 'installer', base: VIRTUAL_BASE, exe };
  return null;
}

function livelySettings(lively) {
  try {
    return JSON.parse(fs.readFileSync(path.join(lively.base, 'Settings.json'), 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return {};
  }
}

/** Lively's library folder: the path Lively writes in its files, and the path on disk. */
function libraryDirs(lively) {
  const s = livelySettings(lively);
  const virt = s.WallpaperDir || path.join(VIRTUAL_BASE, 'Library');
  const real = lively.kind === 'store' && virt.toLowerCase().startsWith(VIRTUAL_BASE.toLowerCase()) ? STORE_BASE + virt.slice(VIRTUAL_BASE.length) : virt;
  return { virt, real };
}

/** Every Cozy Desktop wallpaper folder inside Lively's library (for approving access). */
function findCozyFoldersInLively() {
  const out = [];
  // automated tests point this at a fake library instead of the real Lively one
  if (process.env.COZY_TEST === '1' && process.env.COZY_LIVELY_LIBRARY) {
    const dir = path.resolve(process.env.COZY_LIVELY_LIBRARY);
    for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      const f = path.join(dir, name);
      if (fs.existsSync(path.join(f, 'cozy-wallpaper.json'))) out.push(f);
    }
    return out;
  }
  for (const lively of [
    { kind: 'store', base: STORE_BASE },
    { kind: 'installer', base: VIRTUAL_BASE },
  ]) {
    if (!fs.existsSync(lively.base)) continue;
    const dir = path.join(libraryDirs(lively).real, 'wallpapers');
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name);
      if (fs.existsSync(path.join(f, 'cozy-wallpaper.json')) && fs.existsSync(path.join(f, 'LivelyInfo.json'))) out.push(f);
    }
  }
  return out;
}

/** Install the folder into Lively's library and make it the wallpaper of the main screen. */
async function applyInLively(folder) {
  const lively = findLively();
  if (!lively) return { ok: false, error: 'Lively Wallpaper tidak ditemukan.' };
  if (!fs.existsSync(path.join(folder, 'LivelyInfo.json'))) return { ok: false, error: 'Folder wallpaper belum disiapkan.' };
  const settings = livelySettings(lively);
  if (!settings.SelectedDisplay) return { ok: false, error: 'Buka Lively sekali dulu (pengaturan layarnya belum ada), lalu coba lagi.' };

  // 1. close Lively (it rewrites its files on exit otherwise)
  await new Promise((resolve) =>
    execFile('taskkill', ['/F', '/IM', 'Lively.exe', '/IM', 'Lively.UI.WinUI.exe', '/IM', 'Lively.Player.WebView2.exe', '/IM', 'Lively.Watchdog.exe'], { windowsHide: true }, () => resolve()),
  );
  await new Promise((r) => setTimeout(r, 1500));

  // 2. copy into the library + make it the wallpaper of the selected screen
  const { virt, real } = libraryDirs(lively);
  const target = path.join(real, 'wallpapers', 'cozydesktop');
  fs.rmSync(target, { recursive: true, force: true });
  copyDir(folder, target);
  const layout = [{ LivelyInfoPath: path.join(virt, 'wallpapers', 'cozydesktop'), Display: settings.SelectedDisplay }];
  fs.writeFileSync(path.join(lively.base, 'WallpaperLayout.json'), JSON.stringify(layout, null, 2));

  // 3. start Lively again — it restores the wallpaper from the layout
  if (lively.kind === 'store') spawn('explorer.exe', [`shell:AppsFolder\\${STORE_PFN}!App`], { detached: true, stdio: 'ignore' }).unref();
  else spawn(lively.exe, [], { detached: true, stdio: 'ignore' }).unref();
  return { ok: true, kind: lively.kind, target };
}

module.exports = { defaultFolder, prepare, findLively, applyInLively, findCozyFoldersInLively };
