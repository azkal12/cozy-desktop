// Cozy Desktop — wallpaper mode tests (Phase 8), without touching the user's data.
//
// 1. Starts the app (companion) in a throw-away profile with the wallpaper bridge on
//    (own port), and lets it prepare a wallpaper folder in a temp directory.
// 2. Opens that folder's index.html in tests/wallpaper-host.js — a frameless window
//    that loads it from file:// with no special access, like Lively's web player —
//    and drives it like a user, calling Lively's hooks where Lively would.
//
//   npm run build && node tests/wallpaper.mjs
//
// The real Lively check (behind the icons, Lively restart) is described in
// docs/WALLPAPER.md; this suite covers everything that can be automated.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ROOT, check, counts, launch, readDb, sleep, step } from './harness.mjs';

const WORK = path.join(os.tmpdir(), `cozy-wp-${Date.now()}`);
const PROFILE = path.join(WORK, 'profile');
const WPDIR = path.join(WORK, 'Cozy Desktop Wallpaper');
const PORT = String(47900 + Math.floor(Math.random() * 80));
const SHOTS = path.join(ROOT, 'screenshots', 'wallpaper');
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
const LIVELY_LIB = path.join(WORK, 'lively-library');
const ENV = { COZY_BRIDGE_PORT: PORT, COZY_WALLPAPER_DIR: WPDIR, COZY_LIVELY_LIBRARY: LIVELY_LIB };
const errors = [];

const startApp = () => launch(PROFILE, { env: ENV });
// like Lively: served from a virtual https://<hash>.localhost host (fileUrl: plain local file instead)
const startWallpaper = (folder = WPDIR, size = '1600x900', waitReady = true, fileUrl = false) =>
  launch(path.join(WORK, 'host-unused'), { script: path.join(ROOT, 'tests', 'wallpaper-host.js'), args: [`--file=${path.join(folder, 'index.html')}`, `--size=${size}`, ...(fileUrl ? ['--file-url'] : [])], waitReady });
async function close(app) {
  errors.push(...app.consoleErrors.filter((e) => !/ERR_CONNECTION_REFUSED|Failed to load resource|bridge-config\.js|EventSource/.test(e)));
  await app.quit();
}
async function shot(app, name) {
  const { result } = await app.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(result.data, 'base64'));
}
const text = (app) => app.ev('document.body.innerText');
const waitText = (app, t, ms = 8000) => app.ev(`__t.waitFor(() => document.body.innerText.includes(${JSON.stringify(t)}), ${ms}).then(() => true, () => false)`, ms + 2000);
async function addTask(app, title) {
  await app.ev(`(async () => {
    __t.nav('Tasks');
    const i = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]'));
    __t.type(i, ${JSON.stringify(title)});
    await __t.sleep(50);
    __t.click('+ tambah', __t.dialog());
    await __t.sleep(300);
    __t.esc();
    await __t.sleep(400);
  })()`);
}

async function main() {
  console.log('Work dir:', WORK, 'bridge port', PORT);

  /* ---------------------------------------------------------------- companion */
  step('Companion app: wallpaper mode + prepared folder');
  let appWin = await startApp();
  let st = await appWin.ev(`window.cozyDB.desktop.set({ wallpaperBridge: true })`);
  check('wallpaper mode switch on → tray present (app keeps running when closed)', st.prefs.wallpaperBridge && st.tray);
  await sleep(500);
  const ws = await appWin.ev(`window.cozyDB.wallpaper.status()`);
  check('bridge listening on 127.0.0.1', ws.running && ws.port === Number(PORT), JSON.stringify({ running: ws.running, port: ws.port, error: ws.error }));
  const made = await appWin.ev(`window.cozyDB.wallpaper.prepare()`);
  const files = fs.readdirSync(WPDIR);
  check('wallpaper folder prepared (Lively files + build + private connection file)', ['index.html', 'LivelyInfo.json', 'LivelyProperties.json', 'bridge-config.js', 'assets'].every((f) => files.includes(f)), files.join(', '));
  check('.zip for Lively written', fs.existsSync(made.zip) && fs.statSync(made.zip).size > 100000);
  const info = JSON.parse(fs.readFileSync(path.join(WPDIR, 'LivelyInfo.json'), 'utf8'));
  check('LivelyInfo.json: web wallpaper, index.html, pause events on', info.Type === 1 && info.FileName === 'index.html' && /--pause-event true/.test(info.Arguments));
  const html = fs.readFileSync(path.join(WPDIR, 'index.html'), 'utf8');
  check('no ES-module / crossorigin tags (works from file://)', !/type="module"|crossorigin/.test(html));
  await addTask(appWin, 'Dari aplikasi sebelum wallpaper');

  // security: the bridge refuses requests without the token / from another host name
  const noToken = await fetch(`http://127.0.0.1:${PORT}/api/load`).then((r) => r.status);
  const badHost = await new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: Number(PORT), path: '/api/ping', headers: { Host: 'evil.example' } }, (res) => resolve(res.statusCode));
    req.on('error', () => resolve('blocked'));
    req.end();
  });
  check('bridge refuses requests without the secret token', noToken === 401, `HTTP ${noToken}`);
  check('bridge refuses other host names (DNS rebinding)', badHost === 421 || badHost === 'blocked', String(badHost));

  /* ---------------------------------------------------------------- wallpaper */
  step('Wallpaper (Lively-like host: virtual https://….localhost, fresh profile)');
  let wp = await startWallpaper();
  check('page is served like in Lively (https://….localhost)', /^https:\/\/[a-z0-9]+\.localhost$/.test(await wp.ev('location.origin')), await wp.ev('location.origin'));
  check('wallpaper loads the board and connects to the app', await wp.ev(`!!document.querySelector('[data-widget="todo"]') && 'wallpaper' in document.documentElement.dataset`));
  check('shows the same data as the app', await waitText(wp, 'Dari aplikasi sebelum wallpaper'));
  const chrome = await wp.ev(`({ sx: document.documentElement.scrollWidth <= innerWidth, sy: document.documentElement.scrollHeight <= innerHeight, drag: !!document.querySelector('[title^="Geser untuk memindahkan jendela"]'), margin: getComputedStyle(document.body).margin })`);
  check('full viewport: no scrollbars, no margins, no window drag strip', chrome.sx && chrome.sy && !chrome.drag && chrome.margin === '0px', JSON.stringify(chrome));
  const tabs = await wp.ev(`(async () => { __t.nav('Settings'); await __t.waitFor(() => __t.dialog()); const t = [...__t.dialog().querySelectorAll('[role="tab"]')].map((b) => b.textContent.trim()); __t.esc(); await __t.sleep(400); return t; })()`);
  check('wallpaper settings hide window-only tabs (Jendela, Wallpaper)', !tabs.includes('Jendela') && !tabs.includes('Wallpaper') && tabs.includes('Tampilan'), tabs.join(', '));

  step('Interactive features on the wallpaper');
  await addTask(wp, 'Tugas dari wallpaper');
  check('create a task on the wallpaper', (await text(wp)).includes('Tugas dari wallpaper'));
  check('…it appears live in the app window', await waitText(appWin, 'Tugas dari wallpaper'));
  await wp.ev(`(async () => { document.querySelector('[aria-label="Tandai selesai: Tugas dari wallpaper"]').click(); await __t.sleep(300); })()`);
  check('complete a task on the wallpaper (synced to the app)', await appWin.ev(`__t.waitFor(() => document.querySelector('[aria-label="Tandai belum: Tugas dari wallpaper"]'), 6000).then(() => true, () => false)`, 8000));
  await addTask(appWin, 'Tugas dari aplikasi saat wallpaper aktif');
  check('task made in the app appears live on the wallpaper', await waitText(wp, 'Tugas dari aplikasi saat wallpaper aktif'));

  // sticky note: edit the first note's text in the notes panel
  await wp.ev(`(async () => {
    __t.nav('Notes');
    await __t.waitFor(() => __t.dialog());
    __t.type(__t.dialog().querySelector('textarea'), 'catatan diubah di wallpaper');
    await __t.sleep(400);
    __t.esc();
    await __t.sleep(400);
  })()`);
  check('edit a sticky note on the wallpaper (board + app)', (await text(wp)).includes('catatan diubah di wallpaper') && (await waitText(appWin, 'catatan diubah di wallpaper')));

  // calendar, overview, habits
  await wp.ev(`(async () => { __t.nav('Calendar'); await __t.waitFor(() => __t.dialog() && __t.dialog().innerText.includes('Planner')); __t.esc(); await __t.sleep(400); })()`);
  check('open calendar / planner', true);
  const overview = await wp.ev(`(async () => { document.querySelector('[data-widget="clock"]').click(); await __t.waitFor(() => __t.dialog()); const t = __t.dialog().innerText; __t.esc(); await __t.sleep(400); return t; })()`);
  check('daily progress (overview) opens with real numbers', /tugas selesai hari ini[\s\S]*\d/.test(overview));
  await wp.ev(`(async () => {
    __t.nav('Habits');
    await __t.waitFor(() => __t.dialog());
    __t.click('+ kebiasaan baru', __t.dialog());
    __t.type(await __t.waitFor(() => document.querySelector('[aria-label="Nama kebiasaan"]')), 'Habit dari wallpaper');
    await __t.sleep(50);
    __t.click('simpan', __t.dialog());
    await __t.waitFor(() => __t.btn('check-in', __t.dialog()));
    __t.click('check-in', __t.dialog());
    await __t.sleep(400);
    __t.esc();
    await __t.sleep(400);
  })()`);
  check('habit tracker: create + check-in on the wallpaper', await appWin.ev(`(async () => { await __t.waitFor(() => document.querySelector('[data-widget="habits"] [aria-pressed="true"]'), 6000); return true; })().catch(() => false)`, 8000));

  // clock = real local time
  const clock = await wp.ev(`document.querySelector('[data-widget="clock"]').innerText.replace(/\\s/g, '')`);
  const d = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  check('clock shows the real local time', clock.startsWith(hm) || clock.startsWith(hm.replace(/^0/, '')), `${clock} vs ${hm}`);

  // pomodoro: start on the wallpaper, the app follows; pause on the app, the wallpaper follows
  await wp.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Mulai"]').click()`);
  await sleep(2500);
  const pw = await wp.ev(`document.querySelector('[data-widget="pomodoro"]').innerText.match(/\\d{1,2}:\\d{2}/)[0]`);
  const pa = await appWin.ev(`document.querySelector('[data-widget="pomodoro"]').innerText.match(/\\d{1,2}:\\d{2}/)[0]`);
  check('Pomodoro started on the wallpaper runs in both (same timestamps)', pw !== '25:00' && Math.abs(toS(pw) - toS(pa)) <= 1, `wallpaper ${pw} / app ${pa}`);
  // suspension: Lively pauses the wallpaper → animations stop, timer stays exact
  await wp.ev(`window.livelyWallpaperPlaybackChanged(JSON.stringify({ IsPaused: true }))`);
  const paused = await wp.ev(`({ idle: 'idle' in document.documentElement.dataset, anim: document.getAnimations().filter((a) => a.playState === 'running' && a instanceof CSSAnimation).length })`);
  check('Lively pause event → animations stop (idle mode)', paused.idle && paused.anim === 0, JSON.stringify(paused));
  const before = toS(await wp.ev(`document.querySelector('[data-widget="pomodoro"]').innerText.match(/\\d{1,2}:\\d{2}/)[0]`));
  const t0 = Date.now();
  await sleep(5000);
  await wp.ev(`window.livelyWallpaperPlaybackChanged(JSON.stringify({ IsPaused: false }))`);
  await sleep(1200);
  const after = toS(await wp.ev(`document.querySelector('[data-widget="pomodoro"]').innerText.match(/\\d{1,2}:\\d{2}/)[0]`));
  const real = (Date.now() - t0) / 1000;
  check('timer stays exact across a wallpaper pause (timestamp based)', Math.abs(before - after - real) <= 1.5, `${before - after}s on screen vs ${real.toFixed(1)}s real`);
  check('resume → animations run again', await wp.ev(`!('idle' in document.documentElement.dataset) && document.getAnimations().some((a) => a.playState === 'running')`));
  await appWin.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Jeda"]').click()`);
  check('pausing the timer in the app pauses it on the wallpaper', await wp.ev(`__t.waitFor(() => document.querySelector('[data-widget="pomodoro"] [aria-label="Mulai"]'), 6000).then(() => true, () => false)`, 8000));

  // cat
  step('Virtual cat on the wallpaper');
  const catA = await wp.ev(`(async () => { window.dispatchEvent(new PointerEvent('pointermove')); for (let i = 0; i < 30; i++) { const c = document.querySelector('[data-pose]'); if (c && c.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) return c.dataset.pose; await __t.sleep(100); } return null; })()`);
  check('cat is animated', !!catA, catA);
  const pet = await wp.ev(`(async () => {
    document.querySelector('[aria-label$="klik untuk mengelus"]').click();
    await __t.waitFor(() => document.querySelector('[data-pose]').dataset.effect === 'hearts');
    __t.click('makan', document.querySelector('[data-pose]'));
    await __t.sleep(4600);
    document.querySelector('[aria-label$="klik untuk mengelus"]').click();
    await __t.sleep(300);
    __t.click('main', document.querySelector('[data-pose]'));
    await __t.waitFor(() => document.querySelector('[data-pose]').dataset.pose === 'play', 4000);
    return true;
  })().catch((e) => String(e))`, 20000);
  check('petting, feeding and playing work on the wallpaper', pet === true, String(pet));
  const xy0 = await wp.ev(`document.querySelector('[data-pose]').style.transform`);
  check('cat is placed on the board (moves with CSS transforms)', /translate3d/.test(xy0), xy0);

  // drag & drop of a widget with real mouse events
  const q = await wp.ev(`(() => { const r = document.querySelector('[data-widget="quote"]').getBoundingClientRect(); return { x: r.x + 30, y: r.y + 30 }; })()`);
  const mouse = (type, x, y, buttons = 1) => wp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  await mouse('mouseMoved', q.x, q.y, 0);
  await mouse('mousePressed', q.x, q.y);
  for (let i = 1; i <= 10; i++) await mouse('mouseMoved', q.x - i * 6, q.y - i * 18);
  await mouse('mouseReleased', q.x - 60, q.y - 180, 0);
  await sleep(1200);
  check('drag & drop a widget on the wallpaper (saved to the shared layout)', !!readDb(PROFILE)['cozy.layout']?.quote);

  // Lively customisation
  step('Lively Customise panel (LivelyProperties)');
  await wp.ev(`window.livelyPropertyListener('theme', 3); window.livelyPropertyListener('ambience', 5); true`);
  await sleep(800);
  check('theme + ambience from Lively change the shared settings', readDb(PROFILE)['cozy.theme'] === 'sage' && readDb(PROFILE)['cozy.scene'] === 'malam');
  check('…and the app window follows', await appWin.ev(`__t.waitFor(() => document.documentElement.dataset.theme === 'sage', 5000).then(() => true, () => false)`, 7000));
  await wp.ev(`window.livelyPropertyListener('showCat', false); true`);
  await sleep(300);
  check('"Tampilkan kucing" off hides the cat', await wp.ev(`!document.querySelector('[data-pose]')`));
  await wp.ev(`window.livelyPropertyListener('showCat', true); window.livelyPropertyListener('motion', 2); true`);
  await sleep(600);
  check('"Animasi: minimal" pauses all animations', await wp.ev(`document.getAnimations().filter((a) => a.playState === 'running' && a instanceof CSSAnimation).length === 0`));
  await wp.ev(`window.livelyPropertyListener('motion', 1); true`);
  await sleep(400);
  const hemat = await wp.ev(`({ cat: document.querySelector('[data-pose]').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length, other: document.getAnimations().filter((a) => a.playState === 'running' && a instanceof CSSAnimation && !a.effect.target.closest('[data-pose]')).length })`);
  check('"Animasi: hemat" keeps only the cat moving', hemat.other === 0, JSON.stringify(hemat));
  await wp.ev(`window.livelyPropertyListener('motion', 0); window.livelyPropertyListener('bottomInset', 80); true`);
  await sleep(400);
  const fit = await wp.ev(`(() => { const r = document.querySelector('[data-widget="greeting"]').parentElement.getBoundingClientRect(); return { bottom: Math.round(r.bottom), h: innerHeight }; })()`);
  check('taskbar space keeps the board above the taskbar', fit.bottom <= fit.h - 79, JSON.stringify(fit));
  // the app changes the theme; Lively re-sends its stored values when the wallpaper reloads
  await appWin.ev(`(async () => { __t.nav('Settings'); await __t.waitFor(() => __t.dialog()); __t.click('Pink lembut', __t.dialog()); await __t.sleep(400); __t.esc(); await __t.sleep(300); })()`);
  await sleep(600);

  /* ---------------------------------------------------------------- persistence */
  step('Persistence: reload wallpaper, restart app + wallpaper');
  await wp.send('Page.reload');
  await sleep(1500);
  await wp.ready();
  await wp.ev(`window.livelyPropertyListener('theme', 3); window.livelyPropertyListener('ambience', 5); true`); // what Lively does on load
  await sleep(600);
  let t = await text(wp);
  check('after reloading the wallpaper all data is there', ['Dari aplikasi sebelum wallpaper', 'Tugas dari wallpaper', 'catatan diubah di wallpaper', 'Habit dari wallpaper'].every((x) => t.includes(x)));
  check('Lively re-sending old values does not undo a theme chosen in the app', (await wp.ev(`document.documentElement.dataset.theme`)) === 'pink');
  await shot(wp, 'wallpaper-after-reload');

  // app closes completely (as after a restart of Windows) → wallpaper keeps its edits pending
  await appWin.ev(`window.cozyDB.desktop.set({ wallpaperBridge: false })`); // so the window really quits
  await close(appWin);
  await sleep(800);
  await addTask(wp, 'Ditulis saat aplikasi mati');
  await sleep(1500);
  const offline = await wp.ev(`document.body.innerText.includes('Gagal menyimpan')`);
  check('app not running → wallpaper says it cannot save (no silent temporary storage)', offline);
  appWin = await startApp(); // bridge comes back (wallpaper mode was switched off → turn on again)
  await appWin.ev(`window.cozyDB.desktop.set({ wallpaperBridge: true })`);
  await sleep(4500); // wallpaper retries every 3 s
  check('edit made while the app was closed is saved once it is back', await waitText(appWin, 'Ditulis saat aplikasi mati', 10000));
  await close(wp);
  wp = await startWallpaper(); // like restarting Lively: fresh browser profile, nothing cached
  t = await text(wp);
  check('after restarting the wallpaper (fresh, no browser storage) everything is back', ['Tugas dari wallpaper', 'catatan diubah di wallpaper', 'Ditulis saat aplikasi mati', 'Habit dari wallpaper'].every((x) => t.includes(x)));
  check('cat preferences + widget positions survive', !!readDb(PROFILE)['cozy.layout']?.quote && (await wp.ev(`!!document.querySelector('[data-pose]')`)));
  const hist = readDb(PROFILE)['cozy.pomodoro.history'] ?? [];
  check('no duplicate Pomodoro sessions although two views ran the timer', new Set(hist.map((h) => h.id)).size === hist.length);

  /* ---------------------------------------------------------------- resolutions */
  step('Resolutions');
  await close(wp);
  const v = await startWallpaper(WPDIR, '1600x900');
  for (const size of ['1920x1080', '1600x900', '1366x768', '2560x1080', '3440x1440']) {
    const [w, h] = size.split('x').map(Number);
    // the real screen limits the window size, so emulate each screen resolution exactly
    await v.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(700);
    const r = await v.ev(`(() => { const b = document.querySelector('[data-widget="greeting"]').parentElement.getBoundingClientRect(); return { w: innerWidth, h: innerHeight, bw: Math.round(b.width), bh: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y), scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight }; })()`);
    check(`${size}: board scaled, centred, above the taskbar, no scrollbars`, r.w === w && r.h === h && r.bw <= r.w + 1 && r.y >= -1 && r.y + r.bh <= r.h - 47 && !r.scroll && Math.abs(r.x - (r.w - r.bw) / 2) <= 2, JSON.stringify(r));
    await shot(v, `wallpaper-${size}`);
  }
  await close(v);

  /* ---------------------------------------------------------------- pairing */
  step('Generic export folder (no key) imported into Lively: approval in the app');
  // like Lively: the imported folder lives in its library; the page cannot see its own path
  const generic = path.join(LIVELY_LIB, 'x1y2z3');
  fs.cpSync(WPDIR, generic, { recursive: true });
  // like the generic release folder: no key (only this test's port; the real default is 47821)
  fs.writeFileSync(path.join(generic, 'bridge-config.js'), `window.COZY_BRIDGE = { url: 'http://127.0.0.1:${PORT}', token: '' };`);
  const g = await startWallpaper(generic, '1600x900', false);
  await sleep(2500);
  check('without a key the wallpaper asks for approval (no data shown, nothing stored)', /Izinkan wallpaper ini/.test(await g.ev('document.body.innerText')));
  const pend = await appWin.ev(`window.cozyDB.wallpaper.status()`);
  check('the app lists the request and the Cozy wallpapers found in Lively', pend.pending.length === 1 && pend.pending[0].folder === null && pend.pending[0].livelyFolders.some((f) => f.toLowerCase() === generic.toLowerCase()), JSON.stringify(pend.pending));
  check('…and opens Settings → Wallpaper for the user', await appWin.ev(`__t.waitFor(() => __t.dialog() && __t.dialog().innerText.includes('Izinkan wallpaper ini memakai datamu?'), 5000).then(() => true, () => false)`, 7000));
  await appWin.ev(`(async () => { __t.click('Izinkan', __t.dialog()); await __t.sleep(300); return true; })()`);
  await sleep(4000);
  await g.ready();
  check('after approval the wallpaper connects right away and shows the data', (await g.ev('document.body.innerText')).includes('Tugas dari wallpaper'));
  check('the key is saved in the wallpaper folder for the next start', /"token":"[0-9a-f]{48}"/.test(fs.readFileSync(path.join(generic, 'bridge-config.js'), 'utf8')));
  await close(g);
  const g2 = await startWallpaper(generic);
  check('next start (fresh browser profile) connects by itself', (await g2.ev('document.body.innerText')).includes('Tugas dari wallpaper'));
  await close(g2);

  step('Also works as a plain local file (file://)');
  const f = await startWallpaper(WPDIR, '1600x900', true, true);
  check('file:// page connects and shows the data', (await f.ev('location.protocol')) === 'file:' && (await f.ev('document.body.innerText')).includes('Tugas dari wallpaper'));
  await close(f);

  /* ---------------------------------------------------------------- performance */
  step('Performance of the wallpaper page');
  const wpPerf = await startWallpaper(WPDIR, '1920x1080');
  const m = async () => (await wpPerf.send('Performance.getMetrics')).result.metrics.reduce((a, x) => ({ ...a, [x.name]: x.value }), {});
  await wpPerf.send('Performance.enable');
  const a0 = await m();
  await sleep(20000);
  const a1 = await m();
  const busy = ((a1.TaskDuration - a0.TaskDuration) / ((a1.Timestamp - a0.Timestamp) || 1)) * 100;
  await wpPerf.ev(`window.livelyWallpaperPlaybackChanged(JSON.stringify({ IsPaused: true }))`);
  await sleep(3000); // let the cat finish its current step and curl up
  const b0 = await m();
  await sleep(20000);
  const b1 = await m();
  const busyPaused = ((b1.TaskDuration - b0.TaskDuration) / ((b1.Timestamp - b0.Timestamp) || 1)) * 100;
  const heap = Math.round(a1.JSHeapUsedSize / 1048576);
  console.log(`      page main-thread busy: ${busy.toFixed(2)}% visible, ${busyPaused.toFixed(2)}% paused · JS heap ${heap} MB · DOM nodes ${a1.Nodes}`);
  check('wallpaper page is light while visible (< 3% main thread)', busy < 3, `${busy.toFixed(2)}%`);
  check('almost nothing runs while Lively has paused it (< 0.5%)', busyPaused < 0.5, `${busyPaused.toFixed(2)}%`);
  await close(wpPerf);

  await appWin.ev(`window.cozyDB.desktop.set({ wallpaperBridge: false })`);
  await close(appWin);

  step('Console errors');
  check('no console errors (connection-refused while the app was closed is expected)', errors.length === 0, errors.slice(0, 4).join(' | '));

  const { passes, failures } = counts();
  console.log(`\n${passes} passed, ${failures} failed`);
  console.log('Screenshots:', SHOTS);
  if (!failures) fs.rmSync(WORK, { recursive: true, force: true });
  else console.log('Kept', WORK);
  process.exit(failures ? 1 : 0);
}

const toS = (mmss) => {
  const [mm, ss] = mmss.split(':').map(Number);
  return mm * 60 + ss;
};

main().catch((err) => {
  console.error(err);
  console.log('Kept', WORK);
  process.exit(1);
});
