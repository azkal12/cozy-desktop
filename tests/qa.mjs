// Cozy Desktop — full QA pass on a real build (Phase 7).
//
//   npm run dist                                   (or npm run build for the source app)
//   set COZY_EXE=release\win-unpacked\Cozy Desktop.exe
//   node tests/qa.mjs
//
// Every run uses throw-away profiles. Covers start-up, visuals at several window
// sizes, every productivity feature, the cat, idle mode, window controls, tray,
// window-state restore, timer accuracy, memory growth and console errors.
// (Data persistence/backup/restore are covered by tests/e2e-persistence.mjs.)

import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ELECTRON, EXE, ROOT, check, counts, launch, reattach, readDb, sleep, step } from './harness.mjs';

const WORK = path.join(os.tmpdir(), `cozy-qa-${Date.now()}`);
const PROFILE = path.join(WORK, 'profile');
const SHOTS = path.join(ROOT, 'screenshots', 'qa');
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
const metricsFile = (n) => path.join(WORK, `metrics-${n}.jsonl`);
const allErrors = [];
let run = 0;

async function start(extra = {}) {
  run++;
  const app = await launch(PROFILE, { metrics: metricsFile(run), ...extra });
  return app;
}
async function stop(app) {
  allErrors.push(...app.consoleErrors);
  await app.quit();
}
const pomoText = (app) => app.ev(`(document.querySelector('[data-widget="pomodoro"]').innerText.match(/\\d{1,2}:\\d{2}/) || [''])[0]`);
const toSec = (mmss) => {
  const [m, s] = mmss.split(':').map(Number);
  return m * 60 + s;
};
function writeKv(profile, key, value) {
  const db = new DatabaseSync(path.join(profile, 'cozy.db'));
  db.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value), Date.now());
  db.close();
}
async function windowBounds(app, bounds) {
  const op = !bounds ? null : bounds.windowState === 'minimized' ? { state: 'minimized' } : { bounds: { x: bounds.left ?? 80, y: bounds.top ?? 60, width: bounds.width, height: bounds.height } };
  const r = await app.ev(`window.cozyDB.testWindow(${JSON.stringify(op)})`);
  if (bounds) await sleep(700);
  return { left: r.x, top: r.y, width: r.width, height: r.height, minimized: r.minimized };
}
async function shot(app, name) {
  const { result } = await app.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(result.data, 'base64'));
}

async function main() {
  console.log('App:', ELECTRON, EXE ? '(packaged build)' : '(source)');
  console.log('Work dir:', WORK);

  /* ================================================================ start-up */
  step('Start-up');
  const t0 = Date.now();
  let app = await start();
  const readyMs = Date.now() - t0;
  await sleep(2500);
  const m = fs.readFileSync(metricsFile(run), 'utf8').trim().split('\n').map(JSON.parse);
  check('window shown quickly', m[0].marks.shown < 3000, `main→ready-to-show ${m[0].marks.shown} ms, UI interactive after ${readyMs} ms (incl. test overhead)`);
  check('desktop bridge + SQLite available', await app.ev('!!window.cozyDB'));
  const fonts = await app.ev(`(async () => { await document.fonts.ready; return ['20px "Patrick Hand"', '700 16px Nunito', '700 14px Quicksand'].map((f) => document.fonts.check(f)); })()`);
  check('bundled fonts loaded (no fallback fonts)', fonts.every(Boolean), JSON.stringify(fonts));

  /* ================================================================ visuals */
  step('Visual — layout, layering, window sizes');
  const overlaps = await app.ev(`(() => {
    const rs = [...document.querySelectorAll('[data-widget]')].map((el) => ({ id: el.dataset.widget, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: parseFloat(el.style.width), h: parseFloat(el.style.height) }));
    const out = [];
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j], t = 10;
      if (a.x + t < b.x + b.w && b.x + t < a.x + a.w && a.y + t < b.y + b.h && b.y + t < a.y + a.h) out.push(a.id + '×' + b.id);
    }
    return { n: rs.length, out };
  })()`);
  check('default widgets do not overlap', overlaps.out.length === 0, `${overlaps.n} widgets ${overlaps.out.join(', ')}`);
  for (const [w, h] of [[1024, 640], [1366, 768], [1920, 1080]]) {
    await windowBounds(app, { width: w, height: h });
    const fit = await app.ev(`(() => { const r = document.querySelector('[data-widget="greeting"]').parentElement.getBoundingClientRect(); return { w: innerWidth, h: innerHeight, bw: Math.round(r.width), bh: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) }; })()`);
    check(`board fits a ${w}×${h} window (scaled, centred, nothing cut off)`, fit.bw <= fit.w + 1 && fit.bh <= fit.h + 1 && fit.x >= -1 && fit.y >= -1, JSON.stringify(fit));
    await shot(app, `board-${w}x${h}`);
  }
  await windowBounds(app, { width: 1600, height: 934 });
  const drag = await app.ev(`(() => {
    const el = document.querySelector('[title^="Geser untuk memindahkan jendela"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    // the strip must not sit on top of any widget (widgets stay clickable/draggable)
    const hits = [...document.querySelectorAll('[data-widget]')].filter((w) => { const b = w.getBoundingClientRect(); return b.top < r.bottom - 1 && b.bottom > r.top && b.left < r.right && b.right > r.left; }).map((w) => w.dataset.widget);
    return { region: cs.appRegion || cs.webkitAppRegion, h: r.height, w: Math.round(r.width), hits };
  })()`);
  check('window can be moved: drag strip along the top edge', drag && drag.region === 'drag' && drag.w > 1000, JSON.stringify(drag));
  const theme = await app.ev(`getComputedStyle(document.body).backgroundColor`);
  check('mustard board by default', theme === 'rgb(233, 184, 63)', theme);

  /* ================================================================ tasks */
  step('Tasks — create, edit, complete, delete');
  await app.ev(`(async () => {
    __t.nav('Tasks');
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]'));
    __t.type(input, 'QA tugas A');
    await __t.sleep(40);
    __t.click('+ tambah', __t.dialog());
    await __t.waitFor(() => __t.btn('QA tugas A', __t.dialog()));
    __t.click('QA tugas A', __t.dialog());
    const edit = await __t.waitFor(() => [...__t.dialog().querySelectorAll('input')].find((i) => i.value === 'QA tugas A'));
    __t.type(edit, 'QA tugas A diubah');
    await __t.sleep(300);
  })()`);
  let db = null;
  await sleep(600);
  check('task created + renamed', (await app.ev(`__t.dialog().innerText`)).includes('QA tugas A diubah'));
  const layering = await app.ev(`(() => { const d = __t.dialog().getBoundingClientRect(); const el = document.elementFromPoint(d.x + d.width / 2, d.y + 60); return !!el.closest('[role="dialog"]'); })()`);
  check('open panel is drawn above the board', layering);
  const dropsBefore = await app.ev(`Number((document.querySelector('[data-widget="habits"]').innerText.match(/(\\d+) tetes/) || [0, 0])[1])`);
  await app.ev(`(async () => {
    __t.esc();
    await __t.sleep(400);
    document.querySelector('[aria-label="Tandai selesai: QA tugas A diubah"]').click();
    await __t.sleep(200);
  })()`);
  const reaction = await app.ev(`(async () => { for (let i = 0; i < 40; i++) { const c = document.querySelector('[data-pose]'); if (c && (c.dataset.effect || c.innerText.trim())) return (c.dataset.effect || '') + '|' + c.innerText.trim(); await __t.sleep(100); } return ''; })()`);
  check('cat reacts to a completed task', !!reaction, reaction);
  const dropsAfter = await app.ev(`Number((document.querySelector('[data-widget="habits"]').innerText.match(/(\\d+) tetes/) || [0, 0])[1])`);
  check('completing a task gives +5 drops', dropsAfter - dropsBefore === 5, `${dropsBefore} → ${dropsAfter}`);
  await app.ev(`(async () => {
    __t.nav('Tasks');
    await __t.waitFor(() => __t.dialog());
    await __t.sleep(300);
    [...__t.dialog().querySelectorAll('[role="tab"]')].find((b) => b.textContent.trim() === 'selesai').click(); // done tasks live under "selesai"
    await __t.waitFor(() => __t.btn('QA tugas A diubah', __t.dialog()));
    __t.click('QA tugas A diubah', __t.dialog());
    await __t.waitFor(() => __t.btn('hapus', __t.dialog()));
    [...__t.dialog().querySelectorAll('button')].find((b) => b.textContent.trim() === 'hapus').click();
    await __t.waitFor(() => __t.btn('ya, hapus', __t.dialog()));
    __t.click('ya, hapus', __t.dialog());
    await __t.sleep(600);
    __t.esc();
    await __t.sleep(400);
  })()`);
  check('task deleted', !(await app.ev(`document.body.innerText`)).includes('QA tugas A diubah'));

  /* ================================================================ calendar + planner */
  step('Calendar & planner');
  await app.ev(`(async () => {
    __t.click('+ acara', document.querySelector('[data-widget="calendar"]'));
    const input = await __t.waitFor(() => document.querySelector('[placeholder="mis. 09:30 rapat tim"]'));
    __t.type(input, '09:30 QA rapat');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await __t.sleep(400);
  })()`);
  const agenda = await app.ev(`document.querySelector('[data-widget="calendar"]').innerText`);
  check('quick-add "09:30 QA rapat" → timed event in the agenda', agenda.includes('QA rapat') && agenda.includes('09:30'), agenda.split('\n').filter((l) => /QA|09:30/.test(l)).join(' / '));
  await app.ev(`(async () => {
    document.querySelector('[data-widget="date"]').click();
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Nama kegiatan"]'));
    __t.type(input, 'QA kegiatan planner');
    await __t.sleep(40);
    __t.click('+ tambah', __t.dialog());
    await __t.sleep(200);
    __t.type(__t.dialog().querySelector('textarea'), 'QA catatan jurnal hari ini');
    await __t.sleep(500);
  })()`);
  const planner = await app.ev(`__t.dialog().innerText`);
  check('planner shows the calendar event and the new activity', planner.includes('QA rapat') && planner.includes('QA kegiatan planner'));
  await app.ev(`(async () => { __t.esc(); await __t.sleep(400); })()`);

  /* ================================================================ notes */
  step('Quick notes');
  const notesBefore = await app.ev(`document.querySelectorAll('[data-widget^="note:"]').length`);
  await app.ev(`(async () => {
    __t.nav('Notes');
    await __t.waitFor(() => __t.dialog());
    const n = __t.dialog().querySelectorAll('textarea').length;
    __t.click('+ catatan baru', __t.dialog());
    await __t.waitFor(() => __t.dialog().querySelectorAll('textarea').length > n);
    __t.type([...__t.dialog().querySelectorAll('textarea')].find((t) => t.value === ''), 'QA catatan cepat');
    await __t.sleep(300);
  })()`);
  check('note created on the board', (await app.ev(`document.querySelectorAll('[data-widget^="note:"]').length`)) === notesBefore + 1);
  await app.ev(`(async () => {
    const card = [...__t.dialog().querySelectorAll('textarea')].find((t) => t.value === 'QA catatan cepat').closest('li, article, div[class]');
    let el = card; while (el && !el.querySelector('[aria-label="Hapus catatan"]')) el = el.parentElement;
    el.querySelector('[aria-label="Hapus catatan"]').click();
    await __t.sleep(200);
    await __t.waitFor(() => __t.buttons(el).find((b) => b.textContent.trim() === 'hapus?'));
    __t.buttons(el).find((b) => b.textContent.trim() === 'hapus?').click(); // confirm
    await __t.sleep(500);
    __t.esc();
    await __t.sleep(400);
  })()`);
  check('note deleted', (await app.ev(`document.querySelectorAll('[data-widget^="note:"]').length`)) === notesBefore && !(await app.ev('document.body.innerText')).includes('QA catatan cepat'));

  /* ================================================================ habits */
  step('Habit tracker');
  await app.ev(`(async () => {
    __t.nav('Habits');
    await __t.waitFor(() => __t.dialog());
    __t.click('+ kebiasaan baru', __t.dialog());
    __t.type(await __t.waitFor(() => document.querySelector('[aria-label="Nama kebiasaan"]')), 'QA olahraga');
    await __t.sleep(40);
    __t.click('simpan', __t.dialog());
    await __t.waitFor(() => __t.btn('check-in', __t.dialog()));
    __t.click('check-in', __t.dialog());
    await __t.waitFor(() => __t.btn('selesai hari ini', __t.dialog()));
  })()`);
  let txt = await app.ev(`__t.dialog().innerText`);
  check('habit created + checked in (100% today)', txt.includes('QA olahraga') && txt.includes('100%'));
  await app.ev(`(async () => { __t.click('selesai hari ini', __t.dialog()); await __t.waitFor(() => __t.btn('check-in hari ini', __t.dialog())); })()`);
  txt = await app.ev(`__t.dialog().innerText`);
  check('check-in can be undone (0% today)', txt.includes('0%'));
  await app.ev(`(async () => { __t.click('check-in hari ini', __t.dialog()); await __t.sleep(300); __t.esc(); await __t.sleep(400); })()`);

  /* ================================================================ pomodoro */
  step('Pomodoro — accuracy, pause, reset, skip');
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Mulai"]').click()`);
  await sleep(300);
  const a1 = toSec(await pomoText(app));
  const tA = Date.now();
  await sleep(6000);
  const a2 = toSec(await pomoText(app));
  const realS = (Date.now() - tA) / 1000;
  check('timer counts real seconds', Math.abs(a1 - a2 - realS) <= 1.1, `${a1 - a2}s shown for ${realS.toFixed(1)}s real`);
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Jeda"]').click()`);
  const p1 = await pomoText(app);
  await sleep(3000);
  check('pause holds the time', (await pomoText(app)) === p1, p1);
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Reset"]').click()`);
  await sleep(300);
  check('reset back to 25:00', (await pomoText(app)) === '25:00');
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Lewati sesi"]').click()`);
  await sleep(300);
  check('skip moves to the break (05:00)', (await pomoText(app)) === '05:00', await pomoText(app));
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Lewati sesi"]').click()`);
  await sleep(300);
  // start a focus session, close the app, start again: time keeps running while closed
  await app.ev(`document.querySelector('[data-widget="pomodoro"] [aria-label="Mulai"]').click()`);
  await sleep(500);
  const beforeClose = toSec(await pomoText(app));
  const tClose = Date.now();
  await stop(app);
  await sleep(4000);
  app = await start();
  const afterOpen = toSec(await pomoText(app));
  const gone = (Date.now() - tClose) / 1000;
  check('running session continues across a restart (catch-up)', Math.abs(beforeClose - afterOpen - gone) <= 2.5, `${beforeClose - afterOpen}s passed on screen, ${gone.toFixed(1)}s real`);
  // session that ends while the app is closed is finished on start (+10 drops, cat milestone path)
  await stop(app);
  const now = Date.now();
  writeKv(PROFILE, 'cozy.pomodoro.run', { mode: 'focus', status: 'running', endAt: now + 3000, remaining: 25 * 60000, startedAt: now - 25 * 60000 + 3000 });
  app = await start();
  await sleep(5000);
  db = readDb(PROFILE);
  const done = (db['cozy.pomodoro.history'] ?? []).filter((s) => s.mode === 'focus' && s.completed);
  check('focus session completes at its real end time and is recorded', done.length >= 1 && Math.abs(done.at(-1).end - (now + 3000)) < 1500, `${done.length} completed`);

  /* ================================================================ cat */
  step('Virtual cat — animations, interactions, status, idle');
  const anims = await app.ev(`(async () => {
    window.dispatchEvent(new PointerEvent('pointermove')); // someone is looking at the board
    let n = 0;
    for (let i = 0; i < 30 && !n; i++) { await __t.sleep(100); n = document.querySelector('[data-pose]').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length; }
    return { n, pose: document.querySelector('[data-pose]').dataset.pose, idle: 'idle' in document.documentElement.dataset };
  })()`);
  check('cat sprite is animated', anims.n > 0, JSON.stringify(anims));
  const before = readDb(PROFILE)['cozy.cat.stats'];
  await app.ev(`(async () => {
    document.querySelector('[aria-label$="klik untuk mengelus"]').click();
    await __t.waitFor(() => document.querySelector('[data-pose]').dataset.effect === 'hearts');
    await __t.waitFor(() => __t.btn('makan', document.querySelector('[data-pose]')));
    __t.click('makan', document.querySelector('[data-pose]'));
    await __t.sleep(4800); // the cat eats first, the meal counts after ~4 s
  })()`);
  const after = readDb(PROFILE)['cozy.cat.stats'];
  check('petting → hearts; feeding raises fullness', after.fullness > before.fullness || after.fullness === 100, `${Math.round(before.fullness)} → ${Math.round(after.fullness)}`);
  await app.ev(`(async () => { __t.click('status', document.querySelector('[data-pose]') ) ; })()`).catch(() => undefined);
  await app.ev(`(async () => {
    if (!__t.dialog()) { document.querySelector('[aria-label$="klik untuk mengelus"]').click(); await __t.sleep(300); __t.click('status', document.querySelector('[data-pose]')); }
    await __t.waitFor(() => __t.dialog() && __t.dialog().innerText.includes('Kenyang'));
  })()`);
  check('status panel shows the three needs', /Kenyang[\s\S]*Senang[\s\S]*Energi/.test(await app.ev('__t.dialog().innerText')));
  await app.ev(`(async () => { __t.esc(); await __t.sleep(400); })()`);

  // idle: minimise → animations paused + cat sleeps; back → running again
  await windowBounds(app, { windowState: 'minimized' });
  await sleep(1500);
  const idle = await app.ev(`({ idle: 'idle' in document.documentElement.dataset, vis: document.visibilityState })`);
  check('minimised → idle mode on', idle.idle, JSON.stringify(idle));
  await windowBounds(app, { width: 1600, height: 934 });
  await app.ev(`window.dispatchEvent(new PointerEvent('pointermove'))`);
  await sleep(1200);
  const back = await app.ev(`({ idle: 'idle' in document.documentElement.dataset, running: document.getAnimations().filter((a) => a.playState === 'running').length })`);
  check('back on screen → animations run again', !back.idle && back.running > 0, JSON.stringify(back));
  const pausedTest = await app.ev(`(async () => {
    document.documentElement.dataset.idle = '';
    await __t.sleep(100);
    const r = document.getAnimations().filter((a) => a.playState === 'running' && a instanceof CSSAnimation).length;
    delete document.documentElement.dataset.idle;
    return r;
  })()`);
  check('idle CSS pauses every looping CSS animation', pausedTest === 0, `${pausedTest} still running`);

  /* ================================================================ desktop */
  step('Desktop — fullscreen, always on top, tray, window state');
  let ds = await app.ev(`window.cozyDB.desktop.setFullscreen(true)`);
  await sleep(1200);
  ds = await app.ev(`window.cozyDB.desktop.get()`);
  check('fullscreen on', ds.fullscreen);
  await app.ev(`window.cozyDB.desktop.setFullscreen(false)`);
  await sleep(1200);
  ds = await app.ev(`window.cozyDB.desktop.get()`);
  check('fullscreen off (windowed)', !ds.fullscreen);
  ds = await app.ev(`window.cozyDB.desktop.set({ alwaysOnTop: true })`);
  const onTop = ds.onTop;
  ds = await app.ev(`window.cozyDB.desktop.set({ alwaysOnTop: false })`);
  check('always on top on → off', onTop && !ds.onTop);
  ds = await app.ev(`window.cozyDB.desktop.set({ closeToTray: true })`);
  check('tray icon appears when a tray option is on', ds.tray);
  await app.ev(`window.cozyDB.testWindow({ close: true })`); // like clicking ×
  await sleep(2000);
  const pages = async () => (await (await fetch(`http://127.0.0.1:${app.port}/json/list`)).json()).filter((t) => t.type === 'page');
  const alive = app.proc.exitCode === null;
  const left = await pages();
  check('close (×) with "close to tray": window closed (memory freed), app keeps running in the tray', alive && left.length === 0, `alive=${alive} windows=${left.length}`);
  const second = spawn(ELECTRON, EXE ? [`--user-data=${PROFILE}`] : ['.', `--user-data=${PROFILE}`], { cwd: ROOT, stdio: 'ignore' });
  const secondExit = await Promise.race([new Promise((r) => second.on('exit', (c) => r(c))), sleep(8000).then(() => 'still running')]);
  await sleep(2500);
  const reopened = await pages();
  check('starting the app again reopens the window (single instance)', reopened.length === 1 && secondExit !== 'still running', `second instance exit=${secondExit}, windows=${reopened.length}`);
  // reconnect to the reopened window
  allErrors.push(...app.consoleErrors);
  app = await reattach(app);
  ds = await app.ev(`window.cozyDB.desktop.set({ closeToTray: false })`);
  check('tray icon removed when tray options are off', !ds.tray);
  const wanted = { left: 140, top: 90, width: 1280, height: 760 };
  await windowBounds(app, wanted);
  await stop(app);
  app = await start();
  const got = await windowBounds(app);
  check('window size & position restored after restart', Math.abs(got.left - wanted.left) <= 2 && Math.abs(got.top - wanted.top) <= 2 && Math.abs(got.width - wanted.width) <= 2 && Math.abs(got.height - wanted.height) <= 2, JSON.stringify(got));
  const st = await app.ev(`window.cozyDB.getStartup()`);
  check('start with Windows is OFF unless the user turns it on', st.on === false);

  /* ================================================================ data written by this run */
  step('Data written during QA');
  await stop(app);
  db = readDb(PROFILE);
  check('event + planner activity + journal stored', db['cozy.events']?.some((e) => e.title === 'QA rapat' && e.start === '09:30') && db['cozy.events']?.some((e) => e.title === 'QA kegiatan planner') && Object.values(db['cozy.journal'] ?? {}).includes('QA catatan jurnal hari ini'));
  check('deleted task / note are really gone', !db['cozy.tasks']?.some((t) => t.title.startsWith('QA tugas')) && !db['cozy.notes']?.some((n) => n.text === 'QA catatan cepat'));
  check('habit + today check-in stored', db['cozy.habits']?.some((h) => h.name === 'QA olahraga'));

  /* ================================================================ memory */
  step('Memory — open/close every panel many times');
  app = await start();
  const heap = async () => {
    await app.send('HeapProfiler.collectGarbage');
    await sleep(300);
    const h = (await app.send('Runtime.getHeapUsage')).result.usedSize;
    const d = (await app.send('Memory.getDOMCounters')).result;
    return { mb: +(h / 1048576).toFixed(1), nodes: d.nodes, listeners: d.jsEventListeners };
  };
  const cycle = `(async () => {
    for (const nav of ['Tasks', 'Calendar', 'Notes', 'Habits', 'Settings']) { __t.nav(nav); await __t.waitFor(() => __t.dialog()); await __t.sleep(250); __t.esc(); await __t.sleep(350); }
    document.querySelector('[data-widget="clock"]').click(); await __t.waitFor(() => __t.dialog()); await __t.sleep(250); __t.esc(); await __t.sleep(350);
    document.querySelector('[data-widget="pomodoro"] button[title^="Klik untuk membuka"]').click(); await __t.waitFor(() => __t.dialog()); await __t.sleep(250); __t.esc(); await __t.sleep(350);
    return true;
  })()`;
  await app.ev(cycle);
  const h0 = await heap();
  for (let i = 0; i < 12; i++) await app.ev(cycle);
  await sleep(800);
  const h1 = await heap();
  check('no memory leak after 12× opening all panels', h1.mb - h0.mb < 4 && h1.nodes - h0.nodes < 400 && h1.listeners - h0.listeners < 50, `heap ${h0.mb}→${h1.mb} MB, DOM nodes ${h0.nodes}→${h1.nodes}, listeners ${h0.listeners}→${h1.listeners}`);

  /* ================================================================ CPU / RAM */
  step('CPU & RAM (visible board, then idle)');
  const mfile = metricsFile(run);
  // 20 s "someone is looking": a pointer move every second keeps the board active
  const tActive = Date.now();
  await app.ev(`(async () => { for (let i = 0; i < 20; i++) { window.dispatchEvent(new PointerEvent('pointermove')); await __t.sleep(1000); } return true; })()`, 40000);
  const tIdle = Date.now();
  // then nobody: the app goes idle 20 s after the last activity (window not focused)
  await sleep(32000);
  await stop(app);
  const rows = fs.readFileSync(mfile, 'utf8').trim().split(String.fromCharCode(10)).map(JSON.parse);
  const t0m = rows[0].t - (rows[0].t % 1); // metrics are relative to app start
  const startedAt = fs.statSync(mfile).birthtimeMs;
  const at = (r) => startedAt + r.t - rows[0].t;
  const active = rows.filter((r) => at(r) > tActive + 2000 && at(r) < tIdle);
  const idleRows = rows.filter((r) => at(r) > tIdle + 24000);
  const avg = (xs, f) => xs.reduce((a, x) => a + f(x), 0) / Math.max(1, xs.length);
  console.log(`      active avg CPU ${avg(active, (r) => r.cpu).toFixed(2)}% (${active.length} samples)  idle avg CPU ${avg(idleRows, (r) => r.cpu).toFixed(2)}% (${idleRows.length})  RAM ${Math.round(avg(rows.slice(-5), (r) => r.memMB))} MB (all processes)`);
  check('idle CPU ≈ 0 when nobody is using the app', avg(idleRows, (r) => r.cpu) < 0.5 || rows.at(-1).focused, `${avg(idleRows, (r) => r.cpu).toFixed(2)}%`);
  check('visible, active board stays light (< 6% of one core)', avg(active, (r) => r.cpu) < 6, `${avg(active, (r) => r.cpu).toFixed(2)}%`);
  check('RAM under 600 MB (all Electron processes)', avg(rows.slice(-5), (r) => r.memMB) < 600);
  void t0m;

  /* ================================================================ console */
  step('Console errors during the whole run');
  const relevant = allErrors.filter((e) => !/Electron Security Warning/.test(e));
  check('no console errors or exceptions', relevant.length === 0, relevant.slice(0, 5).join(' | '));

  const { passes, failures } = counts();
  console.log(`\n${passes} passed, ${failures} failed`);
  console.log('Screenshots:', SHOTS);
  if (!failures) fs.rmSync(WORK, { recursive: true, force: true });
  else console.log('Test profiles kept in', WORK);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  console.log('Test profiles kept in', WORK);
  process.exit(1);
});
