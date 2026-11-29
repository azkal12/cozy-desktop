# Fitur yang Sudah Diuji — Cozy Desktop 1.1.0

Pengujian dijalankan pada **aplikasi hasil build** (`release\win-unpacked\Cozy Desktop.exe`, Electron 45.5,
Windows 11), bukan sekadar kompilasi. Pengujian menjalankan aplikasi sungguhan dan mengendalikan UI seperti
pengguna (klik, ketik, seret), menutup, lalu membuka aplikasinya lagi. Semua memakai profil sementara.
Data asli tidak tersentuh.

| Rangkaian uji | Perintah | Hasil |
|---|---|---|
| QA lengkap | `npm run test:qa` | **49 / 49 lolos** |
| Wallpaper (host tiruan Lively: `https://….localhost`, profil browser sementara) | `npm run test:wallpaper` | **59 / 59 lolos** |
| Wallpaper di **Lively 2.6.1 (Microsoft Store) sungguhan** | skrip `tests/lively-capture.ps1`, `tests/lively-perf.ps1` | lihat bagian Wallpaper |
| Data, backup & pemulihan | `npm run test:e2e` | **47 / 47 lolos** |
| Exe portable satu-file (smoke) | `node tests/smoke.mjs` | 5 / 5 lolos (start 10–50 detik) |
| ZIP portable setelah diekstrak (smoke) | `node tests/smoke.mjs` | 5 / 5 lolos (start ±2,5 detik) |
| Installer: pasang → jalankan → copot | PowerShell (senyap) + smoke | semua lolos |
| Source code dari ZIP: `npm ci` → `npm run build` | manual | lolos |

## Startup & performa (terukur)
| Ukuran | Hasil |
|---|---|
| Proses mulai → jendela tampil | 0,3–0,6 detik |
| Klik ikon → papan bisa dipakai | ±1,5–2 detik (pertama kali setelah instal ±5 detik karena pemindaian antivirus) |
| CPU saat papan terlihat & dipakai | ±1–2% dari satu core |
| CPU saat aplikasi tidak dipakai (idle / minimize / tray) | ±0,01% |
| RAM, semua proses Electron | ±400–460 MB |
| Memori setelah 12× membuka semua panel | heap JS 5,4 → 6,5 MB, jumlah node DOM & listener stabil (tidak bocor) |
| Ukuran | installer 114 MB · isi aplikasi (app.asar) 1,3 MB |

## Visual
- ✅ 16 widget default tidak saling tumpuk.
- ✅ Papan diskalakan pas dan di tengah pada jendela 1024×640, 1366×768, dan 1920×1080; tidak ada yang terpotong
  (screenshot: `screenshots\qa\`).
- ✅ Font bawaan (Patrick Hand, Nunito, Quicksand) termuat, tanpa fallback.
- ✅ Panel tergambar di atas papan; kucing di atas widget.
- ✅ Latar mustard sebagai default; 5 tema dan 5 suasana sudah dicek lewat screenshot (Phase 6).
- ✅ Strip seret jendela di tepi atas tidak menutupi widget.

## Produktivitas
- ✅ Tugas: buat, ganti nama, selesaikan (+5 tetes dan kucing bereaksi), hapus dengan konfirmasi.
- ✅ Kalender: tambah cepat "09:30 rapat" menjadi acara berjam di agenda.
- ✅ Planner: menampilkan acara kalender, tambah kegiatan, catatan harian tersimpan.
- ✅ Catatan tempel: buat (muncul di papan), hapus dengan konfirmasi.
- ✅ Kebiasaan: buat, check-in (100%), batalkan (0%). Logika streak dan target diuji di Phase 5.
- ✅ Pomodoro:
  - tampilan 6 detik sama dengan 6,0 detik waktu nyata
  - jeda menahan waktu
  - reset ke 25:00
  - skip ke istirahat 05:00
  - sesi tetap berjalan melewati restart (selisih < 0,3 detik)
  - sesi yang selesai saat aplikasi tertutup tercatat pada waktu selesainya yang sebenarnya

## Kucing virtual
- ✅ Sprite beranimasi (napas, ekor, kedip, jalan, tidur, dll.).
- ✅ Elus memunculkan hati; makan menaikkan rasa kenyang (80 → 100); panel status menampilkan 3 kebutuhan.
- ✅ Bereaksi saat tugas selesai (kilau + balon kata).
- ✅ Reaksi check-in, konfeti target mingguan, dan ajakan main setelah sesi fokus ke-3/6 diuji di Phase 5.
- ✅ Saat aplikasi diminimize: mode idle aktif, semua animasi CSS berhenti, kucing tidur.
- ✅ Saat aplikasi kembali dipakai: animasi berjalan lagi.

## Data
- ✅ Task, note, layout (posisi, ukuran, widget tersembunyi), nama dan karakter kucing, habit dan check-in, tema,
  suasana, serta format tanggal/jam kembali setelah restart. Isinya juga dicek langsung di file SQLite.
- ✅ Perubahan tetap ada walaupun aplikasi dimatikan paksa sesaat setelah perubahan.
- ✅ Ekspor menghasilkan JSON berversi (skema 1, checksum) yang terstruktur per bagian.
- ✅ Impor: konfirmasi muncul dulu, tidak ada yang diganti sebelum dikonfirmasi, cadangan "sebelum impor" dibuat,
  dan hasilnya tetap ada setelah restart.
- ✅ Pemulihan dari cadangan otomatis, dan hasilnya tetap ada setelah restart.
- ✅ Validasi menolak 6 jenis file buruk tanpa mengubah data:
  - bukan JSON
  - file aplikasi lain
  - skema lebih baru
  - checksum tidak cocok
  - field wajib hilang
  - nilai tidak valid
- ✅ ID ganda di dalam backup dilaporkan dan dibuang.
- ✅ Upgrade dari data versi lama (localStorage) berjalan, dan cadangan sebelum upgrade disimpan.

## Desktop
- ✅ Layar penuh ↔ jendela.
- ✅ Selalu di atas nyala ↔ mati.
- ✅ Ikon tray muncul/hilang sesuai pengaturan.
- ✅ Tombol × dengan opsi "tutup ke tray": aplikasi tetap berjalan tersembunyi.
- ✅ Membuka aplikasi untuk kedua kalinya memunculkan jendela yang sudah ada (satu instance).
- ✅ Ukuran dan posisi jendela kembali setelah restart.
- ✅ "Mulai bersama Windows" mati secara default.
- ✅ Menutup aplikasi menyimpan semua data.
- ✅ Installer:
  - pemasangan senyap ke folder pilihan selesai (9 detik)
  - shortcut Desktop dan Start Menu dibuat dan mengarah ke exe
  - entri "Aplikasi terinstal" lengkap dengan ikon
  - aplikasi hasil instal berjalan dan menyimpan data
  - uninstall menghapus file, shortcut, dan entri registry
  - folder data pengguna tidak tersentuh
- ✅ Tidak ada error konsol atau exception selama seluruh rangkaian QA.

## Diperiksa tanpa otomasi penuh (lihat KENDALA.md)
- Menyeret jendela lewat strip atas: atribut `app-region: drag` dan posisinya diperiksa. Seretan mouse
  sungguhan tidak diotomasi, supaya kursor pengguna tidak ikut digerakkan.
- Menu klik kanan di ikon tray, dan klik ikon tray, belum diuji. Jalur "buka lagi" sudah diuji lewat membuka
  aplikasi untuk kedua kalinya.
- "Mulai bersama Windows" yang benar-benar dinyalakan belum diuji, karena akan mengubah registry Windows yang
  sungguhan.

## Wallpaper interaktif (Phase 8)

**Di Lively sungguhan** (versi Microsoft Store 2.6.1, WebView2 158), dengan screenshot dari jendela wallpaper Lively
sendiri di `screenshots\lively\`:
- ✅ Lively memuat wallpaper. Lognya mencatat "Restoring wallpaper Cozy Desktop" dan "Opening local project … index.html".
- ✅ Jendela wallpaper berada di bawah `Progman`, yaitu lapisan desktop Windows di belakang ikon. Taskbar tetap di
  atasnya dan bisa dipakai.
- ✅ Wallpaper tersambung ke database: 1 klien aktif, `GET /api/load 200`, `POST /api/apply 200`.
- ✅ Papan lengkap tampil di wallpaper (`lively-wallpaper-live.png`).
- ✅ Tugas yang dibuat di jendela aplikasi muncul di wallpaper dalam ±3 detik (`lively-live-sync.png`).
- ✅ Lively dan companion ditutup lalu dibuka lagi seperti saat Windows menyala: companion mulai diam di tray
  tanpa jendela, Lively memakai profil browser baru, dan semua data kembali (`lively-after-restart.png`).
- ✅ Tombol aplikasi **Pasang & jadikan wallpaper** bekerja pada Lively versi Store.
- ✅ Dipasang dengan data asli pengguna (versi 1.1.0), dan wallpaper tersambung ulang otomatis setelah
  aplikasi dimulai ulang.
- ✅ Performa diukur di Lively: lihat docs/WALLPAPER.md (0,87% CPU total saat terlihat, 0,13% saat dijeda).
- ⏳ Klik/ketik **sungguhan** yang diteruskan Lively: diserahkan ke pengguna (checklist di WALLPAPER.md).
- ⏳ Restart Windows sungguhan: tidak dilakukan. Urutan start Windows sudah disimulasikan (Lively + companion
  `--autostart` di tray).

**Otomatis** (`tests/wallpaper.mjs`, host tiruan Lively: halaman dari `https://<hash>.localhost`, profil browser
baru setiap start, tanpa akses khusus):
- ✅ Folder Lively lengkap; `LivelyInfo.json` (Type 1, `--pause-event true`); tanpa script module atau crossorigin.
- ✅ Jembatan menolak permintaan tanpa kunci (401) dan nama host lain (421).
- ✅ Tampil satu layar penuh, tanpa scrollbar, margin, atau strip seret. Tab Jendela dan Wallpaper disembunyikan.
- ✅ Di wallpaper: buat dan selesaikan tugas, ubah sticky note, buka kalender/planner dan ringkasan, kebiasaan
  + check-in, jam sesuai waktu lokal. Semuanya langsung terlihat juga di jendela aplikasi, dan sebaliknya.
- ✅ Pomodoro dimulai di wallpaper dan berjalan sama di aplikasi. Tetap tepat setelah jeda Lively
  (selisih ≤ 0,2 detik). Dijeda dari aplikasi, wallpaper ikut.
- ✅ Kucing: animasi; elus, makan, dan main berfungsi.
- ✅ Drag & drop widget dengan event mouse sungguhan tersimpan ke layout bersama.
- ✅ Properti Lively:
  - tema dan suasana mengubah pengaturan bersama;
  - nilai yang dikirim ulang Lively tidak menimpa pilihan di aplikasi;
  - tampilkan/sembunyikan kucing;
  - animasi Minimal (semua berhenti) dan Hemat (hanya kucing bergerak);
  - ruang taskbar.
- ✅ Event pause Lively menghentikan semua animasi.
- ✅ Muat ulang wallpaper: semua data ada.
- ✅ Aplikasi ditutup: wallpaper memberi tahu gagal menyimpan. Aplikasi kembali: perubahan tersimpan.
- ✅ Wallpaper dimulai ulang dengan profil browser baru: semua data kembali.
- ✅ Tidak ada sesi Pomodoro ganda.
- ✅ Resolusi 1920×1080, 1600×900, 1366×768, 2560×1080, dan 3440×1440: papan pas, di tengah, di atas
  taskbar, tanpa scrollbar.
- ✅ Folder umum tanpa kunci yang diimpor ke Lively: meminta izin, aplikasi menampilkan permintaan, setelah
  diizinkan langsung tersambung, kunci tersimpan, dan start berikutnya tersambung sendiri.
- ✅ Juga berfungsi sebagai file lokal biasa (`file://`).
- ✅ Main thread 0,8–1,7% saat terlihat dan 0,06–0,08% saat dijeda. Tidak ada error konsol.

**Mode standalone tetap utuh:** QA 49/49 dan data 47/47 lolos lagi pada exe 1.1.0.
