// Quick smoke test of any build: starts it in a throw-away profile, checks the board,
// the database bridge and a data round-trip, then closes it.
//   COZY_EXE="path/to/Cozy Desktop.exe" node tests/smoke.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ELECTRON, check, counts, launch, readDb, sleep } from './harness.mjs';

const profile = path.join(os.tmpdir(), `cozy-smoke-${Date.now()}`);
console.log('App:', ELECTRON);
const t0 = Date.now();
let app = await launch(profile);
check('starts and shows the board', await app.ev(`!!document.querySelector('[data-widget="calendar"]')`), `${Date.now() - t0} ms to interactive`);
check('local database available', await app.ev('!!window.cozyDB'));
await app.ev(`(async () => { __t.nav('Tasks'); const i = await __t.waitFor(() => document.querySelector('[aria-label="Judul tugas baru"]')); __t.type(i, 'smoke'); await __t.sleep(50); __t.click('+ tambah', __t.dialog()); await __t.sleep(500); return true; })()`);
await app.quit();
check('data saved on close', readDb(profile)['cozy.tasks']?.some((t) => t.title === 'smoke'));
app = await launch(profile);
check('data back after restart', (await app.ev('document.body.innerText')).includes('smoke'));
check('no console errors', app.consoleErrors.length === 0, app.consoleErrors.slice(0, 3).join(' | '));
await app.quit();
await sleep(300);
fs.rmSync(profile, { recursive: true, force: true });
const { passes, failures } = counts();
console.log(`${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
