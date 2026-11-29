// Tidies release/ after electron-builder: adds documentation, a source-code zip and
// SHA-256 checksums, and removes builder by-products that users do not need.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = path.join(ROOT, 'release');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

for (const f of fs.readdirSync(REL)) {
  if (f === 'builder-debug.yml' || f === 'builder-effective-config.yaml' || f.endsWith('.blockmap') || f === '.icon-ico' || f.endsWith('.__uninstaller.exe')) {
    fs.rmSync(path.join(REL, f), { recursive: true, force: true });
  }
}

const docs = path.join(REL, 'Dokumentasi');
fs.rmSync(docs, { recursive: true, force: true });
fs.mkdirSync(docs);
for (const f of fs.readdirSync(path.join(ROOT, 'docs'))) fs.copyFileSync(path.join(ROOT, 'docs', f), path.join(docs, f));

// source code (everything needed to develop further; dependencies come back with `npm install`)
const zip = path.join(REL, `Cozy-Desktop-${version}-source.zip`);
fs.rmSync(zip, { force: true });
const include = ['src', 'electron', 'assets', 'scripts', 'tests', 'docs', 'archive', 'wallpaper', 'main.js', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'vite.wallpaper.config.ts', 'README.md', 'Cozy Desktop.cmd', '.gitignore'].filter((p) =>
  fs.existsSync(path.join(ROOT, p)),
);
execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe') : 'tar', ['-a', '-c', '-f', zip, ...include], { cwd: ROOT });

// Lively wallpaper export (generic: no key inside → asks for approval in the app on first run)
const wpOut = path.join(REL, 'cozy-desktop-wallpaper');
fs.rmSync(wpOut, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'dist-wallpaper'), wpOut, { recursive: true });
fs.writeFileSync(
  path.join(wpOut, 'bridge-config.js'),
  ["// No key yet: the wallpaper asks Cozy Desktop for access (approve it in the app).", "window.COZY_BRIDGE = { url: 'http://127.0.0.1:47821', token: '' };", ''].join('\n'),
);
const wpZip = path.join(REL, `Cozy-Desktop-Wallpaper-${version}.zip`);
fs.rmSync(wpZip, { force: true });
execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe') : 'tar', ['-a', '-c', '-f', wpZip, ...fs.readdirSync(wpOut)], { cwd: wpOut });

// portable ZIP: unpack once, starts as fast as the installed app
const portableZip = path.join(REL, `Cozy-Desktop-${version}-win-x64.zip`);
fs.rmSync(portableZip, { force: true });
const staging = path.join(REL, 'Cozy Desktop');
fs.rmSync(staging, { recursive: true, force: true });
fs.cpSync(path.join(REL, 'win-unpacked'), staging, { recursive: true });
execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe') : 'tar', ['-a', '-c', '-f', portableZip, 'Cozy Desktop'], { cwd: REL });
fs.rmSync(staging, { recursive: true, force: true });

fs.writeFileSync(
  path.join(REL, 'BACA-SAYA.txt'),
  String.raw`Cozy Desktop ${version} — papan produktivitas scrapbook untuk Windows
=====================================================================

Pilih salah satu:
  Cozy-Desktop-Setup-${version}.exe     installer (disarankan): shortcut Desktop & Start Menu, bisa di-uninstall
  Cozy-Desktop-${version}-win-x64.zip   portable tanpa instalasi: ekstrak sekali, lalu buka "Cozy Desktop.exe"
  Cozy-Desktop-Portable-${version}.exe  portable satu file (membuka LAMBAT: 10–50 detik, mengekstrak diri tiap kali)
  win-unpacked\Cozy Desktop.exe        versi siap jalan tanpa instalasi (isi ZIP di atas)

Muncul "Windows melindungi PC Anda"? Klik "Info lainnya" lalu "Tetap jalankan"
(aplikasi belum ditandatangani sertifikat berbayar).

Data disimpan di %APPDATA%\cozy-desktop dan tidak ikut terhapus saat uninstall.

Dokumentasi\INSTALASI.md        cara memasang, menghapus, membangun dari source
Dokumentasi\PANDUAN.md          cara memakai semua fitur
Dokumentasi\BACKUP-RESTORE.md   ekspor, impor, pemulihan data
Dokumentasi\FITUR-TERUJI.md     daftar fitur dan hasil pengujian
Dokumentasi\KENDALA.md          kendala yang diketahui
Cozy-Desktop-${version}-source.zip  source code lengkap (npm install lalu npm run dist)
cozy-desktop-wallpaper\           wallpaper interaktif untuk Lively (lihat README.md di dalamnya)
Cozy-Desktop-Wallpaper-${version}.zip  folder yang sama, siap diseret ke Lively
SHA256SUMS.txt                  checksum untuk memeriksa keutuhan file
`.replace(/\n/g, '\r\n'),
);

const sums = [];
for (const f of fs.readdirSync(REL)) {
  const p = path.join(REL, f);
  if (fs.statSync(p).isFile() && /\.(exe|zip)$/.test(f)) sums.push(`${createHash('sha256').update(fs.readFileSync(p)).digest('hex')}  ${f}`);
}
fs.writeFileSync(path.join(REL, 'SHA256SUMS.txt'), sums.join('\r\n') + '\r\n');
console.log('release/ ready:\n' + fs.readdirSync(REL).map((f) => '  ' + f).join('\n'));
