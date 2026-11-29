// Cozy Desktop — end-to-end persistence test (Phase 6 acceptance criteria).
//
// Runs the real app in throw-away profiles, drives the UI over the Chrome DevTools
// Protocol, closes the app, starts it again and checks that everything came back —
// both in the UI and in the SQLite file itself. The user's real profile is never used.
//
//   npm run build && node tests/e2e-persistence.mjs
//   COZY_EXE="release/win-unpacked/Cozy Desktop.exe" node tests/e2e-persistence.mjs
//
// Requires Node 22+ (global WebSocket, node:sqlite).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ELECTRON, check, counts, launch as launchApp, readDb, sleep, snapshots, step } from './harness.mjs';

const WORK = path.join(os.tmpdir(), `cozy-e2e-${Date.now()}`);
const PROFILE = path.join(WORK, 'profile');
const PROFILE_LEGACY = path.join(WORK, 'profile-legacy');
const BACKUP = path.join(WORK, 'backup.json');
fs.mkdirSync(WORK, { recursive: true });
const launch = (profile) => launchApp(profile, { env: { COZY_E2E_FILE: BACKUP } });

/* ================================================================== run */
async function main() {
  console.log('Electron:', ELECTRON);
  console.log('Work dir:', WORK);

  /* ---------------------------------------------------------- run 1: make changes */
  step('Run 1 — fresh profile, create data through the UI');
  let app = await launch(PROFILE);
  check('desktop bridge present (SQLite backend)', await app.ev('!!window.cozyDB'));

  // 1. task
  await app.ev(`(async () => {
    __t.nav('Tasks');
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]'));
    __t.type(input, 'Uji restart: beli kopi');
    await __t.sleep(50);
    __t.click('+ tambah', __t.dialog());
    await __t.waitFor(() => __t.dialog().innerText.includes('Uji restart: beli kopi'));
    __t.esc();
    await __t.sleep(400);
  })()`);

  // 2. note
  await app.ev(`(async () => {
    __t.nav('Notes');
    await __t.waitFor(() => __t.dialog());
    const before = document.querySelectorAll('[role="dialog"] textarea').length;
    __t.click('+ catatan baru', __t.dialog());
    await __t.waitFor(() => document.querySelectorAll('[role="dialog"] textarea').length > before);
    const fresh = [...document.querySelectorAll('[role="dialog"] textarea')].find((t) => t.value === '');
    __t.type(fresh, 'Catatan uji restart 123');
    await __t.sleep(100);
    __t.esc();
    await __t.sleep(400);
  })()`);

  // 3. layout: drag the quote card with real mouse events, hide notepad, resize to-do
  const before = await app.ev(`(() => { const r = document.querySelector('[data-widget="quote"]').getBoundingClientRect(); return { x: r.x + 40, y: r.y + 40 }; })()`);
  const mouse = (type, x, y, buttons = 1) => app.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  await mouse('mouseMoved', before.x, before.y, 0);
  await mouse('mousePressed', before.x, before.y);
  for (let i = 1; i <= 12; i++) await mouse('mouseMoved', before.x - i * 8, before.y - i * 30);
  await mouse('mouseReleased', before.x - 96, before.y - 360, 0);
  await sleep(900);

  await app.ev(`(async () => {
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Dashboard', __t.dialog());
    await __t.sleep(200);
    const row = [...__t.dialog().querySelectorAll('li')].find((li) => li.textContent.includes('Notepad'));
    row.querySelector('input[type=checkbox]').click();
    await __t.sleep(100);
    // hide the habit card below the to-do so the large size fits in place
    [...__t.dialog().querySelectorAll('li')].find((li) => li.textContent.includes('Kebiasaan hari ini')).querySelector('input[type=checkbox]').click();
    await __t.sleep(100);
    __t.click('besar', __t.dialog());
    await __t.sleep(200);
  })()`);

  // 4. cat name (Settings → Kucing) + appearance & preferences
  await app.ev(`(async () => {
    __t.click('Kucing', __t.dialog());
    await __t.sleep(200);
    const input = __t.dialog().querySelector('input:not([type])');
    __t.type(input, 'Kopi');
    __t.dialog().querySelectorAll('button[aria-pressed]')[2].click(); // grey cat
    await __t.sleep(100);
  })()`);
  await app.ev(`(async () => {
    __t.click('Tampilan', __t.dialog());
    await __t.sleep(200);
    __t.click('Hijau sage', __t.dialog());
    __t.click('malam hangat', __t.dialog());
    __t.click('Preferensi', __t.dialog());
    await __t.sleep(200);
    const chips = __t.buttons(__t.dialog());
    chips.find((b) => /^\\d{2}\\/\\d{2}\\/\\d{4}$/.test(b.textContent.trim())).click();
    __t.click('12 jam', __t.dialog());
    await __t.sleep(100);
    __t.esc();
    await __t.sleep(400);
  })()`);

  // 5. habit + today's check-in
  await app.ev(`(async () => {
    __t.nav('Habits');
    await __t.waitFor(() => __t.dialog());
    __t.click('+ kebiasaan baru', __t.dialog());
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Nama kebiasaan"]'));
    __t.type(input, 'Uji minum air');
    await __t.sleep(60);
    __t.click('simpan', __t.dialog());
    await __t.waitFor(() => __t.btn('check-in', __t.dialog()));
    __t.click('check-in', __t.dialog());
    await __t.waitFor(() => __t.btn('selesai hari ini', __t.dialog()));
    __t.esc();
    await __t.sleep(400);
  })()`);

  const quoteBefore = await app.ev(`(() => { const el = document.querySelector('[data-widget="quote"]'); return [Math.round(parseFloat(el.style.left)), Math.round(parseFloat(el.style.top))]; })()`);
  await sleep(600);
  await app.quit();

  step('Database contents after closing');
  let db = readDb(PROFILE);
  check('task stored', db['cozy.tasks']?.some((t) => t.title === 'Uji restart: beli kopi'));
  check('note stored', db['cozy.notes']?.some((n) => n.text === 'Catatan uji restart 123'));
  check('quote position stored', !!db['cozy.layout']?.quote, JSON.stringify(db['cozy.layout']?.quote));
  check('hidden widgets stored', db['cozy.layout.hidden']?.includes('notepad') && db['cozy.layout.hidden']?.includes('habits'));
  check('to-do size stored (taller in place, width limited by the polaroids)', db['cozy.layout']?.todo?.h === 620 && db['cozy.layout']?.todo?.x === 150 && db['cozy.layout']?.todo?.y === 338, JSON.stringify(db['cozy.layout']?.todo));
  check('cat name + character stored', db['cozy.cat.profile']?.name === 'Kopi' && db['cozy.cat.profile']?.coat === 'abu');
  check('habit stored', db['cozy.habits']?.some((h) => h.name === 'Uji minum air'));
  const habitId = db['cozy.habits']?.find((h) => h.name === 'Uji minum air')?.id;
  check('habit check-in stored', !!habitId && Object.keys(db['cozy.habit.log']?.[habitId] ?? {}).length === 1);
  check('theme / ambience / prefs stored', db['cozy.theme'] === 'sage' && db['cozy.scene'] === 'malam' && db['cozy.prefs']?.dateFormat === 'angka' && db['cozy.prefs']?.timeFormat === '12');
  check('rewards start moment stored', typeof db['cozy.rewards.since'] === 'number');
  check('cat status stored', typeof db['cozy.cat.stats']?.fullness === 'number');

  /* ---------------------------------------------------------- run 2: restart */
  step('Run 2 — restart, everything must come back');
  app = await launch(PROFILE);
  const ui = await app.ev(`(() => ({
    text: document.body.innerText,
    quote: (() => { const el = document.querySelector('[data-widget="quote"]'); return [Math.round(parseFloat(el.style.left)), Math.round(parseFloat(el.style.top))]; })(),
    notepad: !!document.querySelector('[data-widget="notepad"]'),
    todoH: document.querySelector('[data-widget="todo"]').style.height,
    theme: document.documentElement.dataset.theme,
    clock: document.querySelector('[data-widget="clock"]').innerText,
    date: document.querySelector('[data-widget="date"]').innerText,
    habitsCard: !!document.querySelector('[data-widget="habits"]'),
  }))()`);
  // habits card is hidden in this profile: show it again from Settings and check it there
  ui.habitChip = await app.ev(`(async () => {
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Dashboard', __t.dialog());
    await __t.sleep(200);
    [...__t.dialog().querySelectorAll('li')].find((li) => li.textContent.includes('Kebiasaan hari ini')).querySelector('input[type=checkbox]').click();
    __t.esc();
    const chips = await __t.waitFor(() => document.querySelectorAll('[data-widget="habits"] button[aria-pressed]').length && document.querySelectorAll('[data-widget="habits"] button[aria-pressed]'));
    return [...chips].map((b) => [b.innerText, b.getAttribute('aria-pressed')]);
  })()`);
  check('1. task back after restart', ui.text.includes('Uji restart: beli kopi'));
  check('2. note back after restart', ui.text.includes('Catatan uji restart 123'));
  check('3. layout back after restart (quote position)', ui.quote[0] === quoteBefore[0] && ui.quote[1] === quoteBefore[1], `${ui.quote} vs ${quoteBefore}`);
  check('3. layout back after restart (hidden widgets, to-do large)', !ui.notepad && !ui.habitsCard && ui.todoH === '620px', `notepad=${ui.notepad} habits=${ui.habitsCard} h=${ui.todoH}`);
  check('4. cat name back after restart', ui.text.includes('Kopi'));
  check('5. habit + check-in back after restart', ui.habitChip.some(([t, p]) => t.includes('Uji minum air') && p === 'true'), JSON.stringify(ui.habitChip));
  check('theme back after restart', ui.theme === 'sage');
  check('time / date format back after restart', /AM|PM/.test(ui.clock) && /^\d{2}\/\d{2}\/\d{4}$/.test(ui.date.trim()), `${ui.clock} | ${ui.date}`);

  /* ---------------------------------------------------------- crash safety */
  step('Crash safety — kill the app right after a change');
  await app.ev(`(async () => {
    __t.nav('Tasks');
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]'));
    __t.type(input, 'Uji crash');
    await __t.sleep(50);
    __t.click('+ tambah', __t.dialog());
    await __t.sleep(1200); // auto-save interval has passed
  })()`);
  await app.kill();
  app = await launch(PROFILE);
  check('change survives a hard kill', (await app.ev(`document.body.innerText`)).includes('Uji crash'));

  /* ---------------------------------------------------------- export */
  step('6. Export backup (Settings → Data & backup)');
  await app.ev(`(async () => {
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Data & backup', __t.dialog());
    await __t.waitFor(() => __t.btn('Ekspor backup', __t.dialog()));
    __t.click('Ekspor backup', __t.dialog());
    await __t.sleep(800);
  })()`);
  const exported = JSON.parse(fs.readFileSync(BACKUP, 'utf8'));
  check('backup file written', exported.app === 'cozy-desktop' && exported.kind === 'backup');
  check('backup has schema version + checksum', exported.schema === 1 && /^fnv1a-[0-9a-f]{8}$/.test(exported.checksum));
  check('backup is structured by section', Array.isArray(exported.data.tasks) && Array.isArray(exported.data.habits?.list) && !!exported.data.cat?.profile && !!exported.data.layout?.positions);
  check('backup contains the test data', exported.data.tasks.some((t) => t.title === 'Uji restart: beli kopi') && exported.data.cat.profile.name === 'Kopi');
  const goodBackup = fs.readFileSync(BACKUP, 'utf8');

  // change data after the backup
  await app.ev(`(async () => {
    __t.esc();
    await __t.sleep(300);
    __t.nav('Tasks');
    const input = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]'));
    __t.type(input, 'Tugas setelah backup');
    await __t.sleep(50);
    __t.click('+ tambah', __t.dialog());
    await __t.sleep(200);
    __t.esc();
    await __t.sleep(300);
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Kucing', __t.dialog());
    await __t.sleep(200);
    __t.type(__t.dialog().querySelector('input:not([type])'), 'Berubah');
    await __t.sleep(600);
  })()`);

  /* ---------------------------------------------------------- validation */
  step('Backup validation — bad files are rejected and nothing changes');
  const dataBefore = JSON.stringify(readDb(PROFILE));
  const bad = {
    'not JSON': '{ "app": "cozy-desktop", ',
    'other app': JSON.stringify({ app: 'something', kind: 'backup', schema: 1, data: {} }),
    'newer schema': JSON.stringify({ ...exported, schema: 99 }),
    'tampered (checksum)': JSON.stringify({ ...exported, data: { ...exported.data, tasks: [] } }),
  };
  // missing required field, checksum recomputed so only the field check can catch it
  {
    const broken = structuredClone(exported);
    delete broken.data.tasks[0].title;
    delete broken.checksum;
    bad['missing required field'] = JSON.stringify(broken);
  }
  {
    const broken = structuredClone(exported);
    broken.data.cat.profile.coat = 'ungu';
    delete broken.checksum;
    bad['invalid value'] = JSON.stringify(broken);
  }
  for (const [name, text] of Object.entries(bad)) {
    fs.writeFileSync(BACKUP, text);
    const res = await app.ev(`(async () => {
      __t.click('Data & backup', __t.dialog());
      await __t.sleep(150);
      __t.click('Impor backup', __t.dialog());
      const box = await __t.waitFor(() => __t.dialog().querySelector('[role="alert"]'));
      const out = box.innerText;
      __t.click('tutup', box);
      return { out, confirm: !!__t.dialog().querySelector('[role="alertdialog"]') };
    })()`);
    check(`rejects ${name}`, !res.confirm && res.out.includes('Tidak ada data yang diubah'), res.out.split('\n').slice(0, 2).join(' / '));
  }
  check('data unchanged after rejected imports', JSON.stringify(readDb(PROFILE)) === dataBefore);

  /* ---------------------------------------------------------- import */
  step('6. Import backup (with confirmation)');
  fs.writeFileSync(BACKUP, goodBackup);
  const confirmText = await app.ev(`(async () => {
    __t.click('Impor backup', __t.dialog());
    const c = await __t.waitFor(() => __t.dialog().querySelector('[role="alertdialog"]'));
    return c.innerText;
  })()`);
  check('confirmation shown before replacing', confirmText.includes('Ganti data dengan backup ini?') && confirmText.includes('data sekarang'));
  check('nothing replaced before confirming', JSON.stringify(readDb(PROFILE)) === dataBefore);
  const snapsBefore = snapshots(PROFILE).length;
  await app.ev(`(() => { __t.click('Ya, impor backup', __t.dialog()); return true; })()`);
  await sleep(1200);
  await app.ready();
  let text = await app.ev('document.body.innerText');
  check('imported data is live (cat name from backup)', text.includes('Kopi') && !text.includes('Berubah'));
  check('changes made after the backup are gone', !text.includes('Tugas setelah backup'));
  check('backup task present', text.includes('Uji restart: beli kopi'));
  check('safety snapshot taken before import', snapshots(PROFILE).length > snapsBefore && snapshots(PROFILE).some((n) => n.includes('sebelum-impor')));
  db = readDb(PROFILE);
  check('no duplicate tasks after import', new Set(db['cozy.tasks'].map((t) => t.id)).size === db['cozy.tasks'].length);

  /* ---------------------------------------------------------- restore */
  step('7. Restore data from an automatic snapshot');
  await app.ev(`(async () => {
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Data & backup', __t.dialog());
    const row = await __t.waitFor(() => [...__t.dialog().querySelectorAll('li')].find((li) => li.innerText.includes('sebelum impor')));
    __t.click('pulihkan', row);
    await __t.waitFor(() => __t.dialog().querySelector('[role="alertdialog"]'));
    __t.click('Ya, pulihkan', __t.dialog());
    return true;
  })()`);
  await sleep(1200);
  await app.ready();
  text = await app.ev('document.body.innerText');
  check('restored the pre-import state', text.includes('Berubah') && text.includes('Tugas setelah backup'));
  await app.quit();
  app = await launch(PROFILE);
  text = await app.ev('document.body.innerText');
  check('restored data survives a restart', text.includes('Berubah') && text.includes('Tugas setelah backup'));

  // import the backup again and check it survives a restart too
  fs.writeFileSync(BACKUP, goodBackup);
  await app.ev(`(async () => {
    __t.nav('Settings');
    await __t.waitFor(() => __t.dialog());
    __t.click('Data & backup', __t.dialog());
    await __t.sleep(150);
    __t.click('Impor backup', __t.dialog());
    await __t.waitFor(() => __t.dialog().querySelector('[role="alertdialog"]'));
    __t.click('Ya, impor backup', __t.dialog());
    return true;
  })()`);
  await sleep(1200);
  await app.ready();
  await app.quit();
  app = await launch(PROFILE);
  text = await app.ev('document.body.innerText');
  check('imported data survives a restart', text.includes('Kopi') && text.includes('Uji restart: beli kopi') && !text.includes('Tugas setelah backup'));

  // duplicates inside a backup are dropped with a warning
  {
    const dup = structuredClone(exported);
    dup.data.tasks.push({ ...dup.data.tasks[0] });
    delete dup.checksum;
    fs.writeFileSync(BACKUP, JSON.stringify(dup));
    const warn = await app.ev(`(async () => {
      __t.nav('Settings');
      await __t.waitFor(() => __t.dialog());
      __t.click('Data & backup', __t.dialog());
      await __t.sleep(150);
      __t.click('Impor backup', __t.dialog());
      const c = await __t.waitFor(() => __t.dialog().querySelector('[role="alertdialog"]'));
      const t = c.innerText;
      __t.click('Batal', c);
      return t;
    })()`);
    check('duplicate ids in a backup are reported and dropped', warn.includes('data ganda dilewati'));
  }
  await app.quit();

  /* ---------------------------------------------------------- upgrade from localStorage */
  step('Upgrade — data saved by Phase 1–5 (localStorage) is moved into the database');
  app = await launch(PROFILE_LEGACY);
  await app.ev(`(() => {
    localStorage.setItem('cozy.tasks', JSON.stringify([{ id: 'old1', text: 'Tugas dari versi lama', done: false }]));
    localStorage.setItem('cozy.cat.profile', JSON.stringify({ name: 'Lama', coat: 'krem', spot: 'keranjang', wander: true }));
    localStorage.setItem('cozy.notes', JSON.stringify([{ id: 'n9', kind: 'ide', color: 'pink', rotate: 2, text: 'catatan versi lama' }]));
    return true;
  })()`);
  await app.quit();
  for (const ext of ['', '-wal', '-shm']) fs.rmSync(path.join(PROFILE_LEGACY, 'cozy.db' + ext), { force: true });
  fs.rmSync(path.join(PROFILE_LEGACY, 'backups'), { recursive: true, force: true });
  app = await launch(PROFILE_LEGACY);
  text = await app.ev('document.body.innerText');
  check('old tasks, notes and cat name are shown', text.includes('Tugas dari versi lama') && text.includes('catatan versi lama') && text.includes('Lama'));
  await sleep(500);
  await app.quit();
  db = readDb(PROFILE_LEGACY);
  check('old data now in the database (tasks upgraded to the new shape)', db['cozy.tasks']?.[0]?.title === 'Tugas dari versi lama' && db['cozy.cat.profile']?.name === 'Lama');
  check('pre-upgrade snapshot kept', snapshots(PROFILE_LEGACY).some((n) => n.includes('harian')));
  const snap = JSON.parse(fs.readFileSync(path.join(PROFILE_LEGACY, 'backups', snapshots(PROFILE_LEGACY).find((n) => n.includes('harian'))), 'utf8'));
  check('snapshot holds the untouched old shape', snap.data.tasks?.[0]?.text === 'Tugas dari versi lama');

  const { passes, failures } = counts();
  console.log(`\n${passes} passed, ${failures} failed`);
  if (!failures) fs.rmSync(WORK, { recursive: true, force: true });
  else console.log('Test profiles kept in', WORK);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  console.log('Test profiles kept in', WORK);
  process.exit(1);
});
