# Cozy Desktop

**Versi 1.1.0** — papan produktivitas personal bergaya *cozy digital scrapbook*: papan mustard bertitik, kertas-kertas yang ditempel, washi tape, klip kertas, dan widget kecil yang hangat.

## Menjalankan

**Pengguna:** pasang `release/Cozy-Desktop-Setup-1.0.0.exe` (lihat [docs/INSTALASI.md](docs/INSTALASI.md)), lalu buka
dari Start Menu / Desktop — tanpa terminal. Panduan: [docs/PANDUAN.md](docs/PANDUAN.md) ·
[docs/BACKUP-RESTORE.md](docs/BACKUP-RESTORE.md) · [docs/FITUR-TERUJI.md](docs/FITUR-TERUJI.md) · [docs/KENDALA.md](docs/KENDALA.md).

**Pengembang** (Node.js 22+):
- `npm install` lalu `npm start` — build dan buka dari source (atau klik dua kali `Cozy Desktop.cmd`)
- `npm run dev` — server pengembangan Vite di http://localhost:5173; `npm run app -- --dev` memuatnya di Electron
- `npm run dist` — build + installer NSIS + exe portable + ZIP + dokumentasi → `release/`
- `npm run test:qa` · `npm run test:e2e` — uji lengkap (profil sementara; `COZY_EXE=release\win-unpacked\Cozy Desktop.exe` untuk menguji build terpaket)

## Teknologi

Electron 45 · React 19 · TypeScript · Vite · CSS Modules · Framer Motion · font Nunito, Quicksand, Patrick Hand (dibundel lokal, tanpa internet).

## Struktur

```
cozy-desktop/
├─ main.js                 Proses utama Electron (jendela, title bar, IPC data, mode capture)
├─ electron/               db.js (SQLite + snapshot), desktop.js (jendela, tray), bridge.js (jembatan wallpaper), wallpaper.js (Lively), preload.js
├─ assets/                 ikon aplikasi & tray (dibuat oleh scripts/make-icons.js)
├─ scripts/                make-icons, ensure-electron (postinstall), finalize-release
├─ tests/                  harness, qa, e2e-persistence, wallpaper (+ host tiruan Lively), smoke, lively-*.ps1
├─ wallpaper/              index.html wallpaper + lively/ (LivelyInfo, LivelyProperties, pratinjau, README)
├─ vite.wallpaper.config.ts  build wallpaper → dist-wallpaper/
├─ docs/                   instalasi, panduan, backup & restore, fitur teruji, kendala
├─ release/                hasil build (installer, portable, ZIP, dokumentasi) — dibuat oleh npm run dist
├─ index.html, vite.config.ts, tsconfig.json
├─ Cozy Desktop.cmd        Peluncur double-click
├─ src/
│  ├─ main.tsx, App.tsx
│  ├─ styles/global.css    Token warna & font
│  ├─ lib/                 storage (state bersama + auto-save ke SQLite), format, ambienceAudio, time, cx
│  ├─ data/                backup (format berversi + validasi), safety (cadangan otomatis)
│  ├─ layout/              posisi default, geometri tabrakan, LayoutContext (simpan/urungkan/reset)
│  ├─ state/               ui, pomodoro, scene, theme, prefs, cat, tasks, events, habits, rewards, migrate
│  └─ components/
│     ├─ Board/            Kanvas 1920×1080 yang diskalakan + latar bertitik + nuansa suasana
│     ├─ Widget/           Kertas yang bisa digeser/diubah ukuran, anti-tumpuk
│     ├─ Modal/  Panels/   Lembar panel: ringkasan, jurnal, polaroid, tata letak
│     ├─ Settings/         Panel Settings: tampilan, kucing, dashboard, preferensi, data & backup
│     ├─ ornaments/        Washi tape, klip kertas, pin
│     ├─ Cat/              CatSprite (pose & warna), Companion, CatBed, CatPanel
│     ├─ Habits/           Art (ikon, tanaman), HabitCard, HabitsPanel
│     ├─ Sidebar/  TopBar/  Decor/  Objects/  Toast/
│     ├─ TodoCard/  Tasks/  CalendarCard/  Planner/  Pomodoro/
│     └─ StickyNotes/  QuoteCard/  WindowScene/
└─ archive/                Tampilan lama (Phase 1 ruangan, pegboard vanilla)
```

## Wallpaper interaktif Lively (Phase 8)

Papan yang sama bisa menjadi **wallpaper Windows** di belakang ikon desktop lewat Lively Wallpaper. Lihat
[docs/WALLPAPER.md](docs/WALLPAPER.md).
- **Build:** `vite.wallpaper.config.ts` → `dist-wallpaper/`, berisi satu script klasik + CSS (font disematkan),
  `LivelyInfo.json` (`--pause-event true`) dan `LivelyProperties.json`. Entry ada di `src/wallpaper/entry.ts`;
  logika aplikasinya sama (`src/boot.tsx`).
- **Data:** Lively tidak menyimpan storage web, jadi wallpaper memakai SQLite aplikasi lewat
  `electron/bridge.js` (HTTP `127.0.0.1:47821`, kunci rahasia, cek Host, CORS hanya untuk halaman lokal),
  dengan sinkron dua arah (Server-Sent Events / IPC). Tidak ada storage sementara diam-diam.
- **Companion:** mode wallpaper membuat aplikasi tetap di tray. Menutup jendela membebaskan memorinya
  (±100 MB tanpa jendela).
- **Lively:** `electron/wallpaper.js` menyiapkan folder + zip (dengan kunci) dan memasangnya ke library dan
  layout Lively (Store/installer). Folder umum meminta izin di aplikasi.
- **Uji:** `tests/wallpaper.mjs` (59 cek, host tiruan Lively `tests/wallpaper-host.js`),
  `tests/lively-capture.ps1` (screenshot + hierarki jendela wallpaper Lively), `tests/lively-perf.ps1`
  (CPU/RAM di Lively).

## Aplikasi desktop & rilis (Phase 7)

- **Packaging:** Electron dipertahankan (bukan Tauri) — sudah stabil & teruji di Windows 11; Tauri butuh toolchain
  Rust dan menulis ulang proses main, SQLite, dan IPC. electron-builder membuat installer NSIS per-user (tanpa admin,
  pilih folder, shortcut, uninstall yang tidak menghapus data), exe portable, dan ZIP portable. Semua dependensi
  dibundel Vite, jadi isi aplikasi hanya 1,3 MB; font hanya subset Latin.
- **Fitur jendela** (Settings → Jendela, semua mati secara default): jendela / layar penuh (F11), ukuran bebas,
  ukuran-posisi-mode diingat (juga aman bila monitor dicabut), strip seret di tepi atas, selalu di atas, simpan ke
  tray saat minimize / tombol ×, mulai bersama Windows (+ opsi mulai di tray), satu instance.
- **Performa:** jendela tampil ±0,3 detik setelah start; ±1–2% CPU saat dipakai; **mode idle** (minimize, tray,
  atau ±20 detik di belakang jendela lain) menghentikan semua animasi CSS dan menidurkan kucing → ±0,01% CPU.
- **Keandalan:** tautan tidak bisa membuka jendela/navigasi baru; bila tampilan crash, muncul dialog muat ulang
  (data aman); folder data dipatok ke `%APPDATA%\cozy-desktop` untuk semua cara menjalankan.
- **QA:** `tests/qa.mjs` (49 cek) + `tests/e2e-persistence.mjs` (47 cek) dijalankan pada exe hasil build; installer
  diuji pasang → jalan → copot. Detail di [docs/FITUR-TERUJI.md](docs/FITUR-TERUJI.md).

## Data, backup & personalisasi (Phase 6)

- **Penyimpanan lokal:** semua data ada di satu file SQLite (`%APPDATA%\cozy-desktop\cozy.db`) lewat `node:sqlite` bawaan Electron — tanpa modul native, tanpa server, tanpa internet. Halaman membaca dari salinan di memori (instan) dan setiap perubahan disimpan otomatis paling lambat ±0,3 detik, satu transaksi per batch (WAL + `synchronous=FULL`), plus simpan terakhir secara sinkron saat jendela ditutup. Gagal tulis → dicoba ulang otomatis dan pengguna diberi tahu.
- **Upgrade aman:** data lama dari localStorage (Phase 1–5) dipindahkan sekali ke database dan aslinya dibiarkan utuh; sebelum migrasi apa pun, cadangan harian dibuat dari data yang belum diubah. File database yang rusak dipindahkan ke samping (`cozy.db.rusak-…`), tidak dihapus.
- **Cadangan otomatis:** `backups\` di folder data — satu per hari (14 terakhir) dan satu tepat sebelum data diganti oleh impor/pemulihan.
- **Backup:** Settings → Data & backup → *Ekspor* (file `.json`) / *Impor* / *Pulihkan dari cadangan otomatis*. Format: `{ app, kind, schema: 1, appVersion, createdAt, summary, checksum, data: { profile, tasks, calendar, planner, notes, pomodoro, habits, rewards, cat, layout, settings, extra } }`. Setiap field divalidasi (tipe, nilai, format tanggal/jam, field wajib), checksum dicek, versi skema yang lebih baru ditolak, data ganda dibuang; file yang gagal ditolak utuh tanpa mengubah apa pun. Sebelum mengganti data selalu ada konfirmasi yang membandingkan isi backup dengan data sekarang.
- **Personalisasi:** tema papan (Mustard klasik, Pink lembut, Hijau sage, Krem vanila, Oranye hangat — juga warna title bar), karakter kucing (oranye, krem, abu-abu, hitam), widget tampil/sembunyi, posisi awal per widget, ukuran to-do, simpan/pulihkan/reset susunan, format tanggal & jam, bunyi & notifikasi timer, durasi pomodoro, mulai bersama Windows.
- **Suasana:** pagi cerah, siang berawan, senja keemasan, petang hujan, malam hangat — masing-masing mengubah pemandangan jendela, pencahayaan papan, dan suara suasana opsional (disintesis, **mati secara default**).

## Interaksi (Phase 2)

Semua widget & objek bisa **digeser** (kursor "grab"). Tekan lalu geser dari bagian kertasnya; klik biasa tetap menjalankan fungsinya. Widget tidak bisa ditaruh menumpuk: kalau dilepas di atas widget lain, ia meluncur ke tempat kosong terdekat (garis merah + label saat sedang menumpuk). To-do dan sticky note bisa diubah ukurannya dari pojok kanan bawah.

| Klik pada… | Hasil |
|---|---|
| Nama di sapaan | ganti nama |
| Pil tanggal | detail agenda hari ini |
| Jam | ringkasan hari ini (tugas, agenda, sesi fokus, suasana, kutipan) |
| Tanggal di kalender | detail agenda (tambah, ubah, hapus, yang akan datang) |
| Layar timer | panel kontrol (start/pause/reset, mode, atur durasi, sesi hari ini) |
| Sticky note | mode edit (teks, label, warna, hapus) |
| Blok "+ catatan" | sticky note baru di tempat kosong |
| Kartu kutipan | kutipan berikutnya |
| Jendela | ganti suasana (papan ikut berubah nuansa) |
| Foto polaroid | foto diperbesar + keterangan |
| Jurnal | jurnal harian (tersimpan per tanggal) |
| Kucing | dielus + menu cepat (makan, main, status) |
| Keranjang kucing | panel status & pengaturan kucing |
| Lilin / tanaman | nyala-padam, disiram |

## Kebiasaan & gamifikasi ringan (Phase 5)

- **Kebiasaan** (sidebar *Habits*, kartu "kebiasaan hari ini" di papan): buat/ubah/hapus, ikon, warna, jadwal hari; check-in harian (klik chip di papan); centang hari mana pun yang sudah lewat untuk mengisi riwayat; minggu ini (Sen–Min), peta bulanan dengan navigasi bulan.
- **Streak:** hari terjadwal berturut-turut. Hari yang tidak terjadwal dilewati; hari ini yang belum dicentang tidak memutus streak. Ada streak sekarang & terbaik.
- **Progres:** persentase hari ini, konsistensi minggu ini, progres bulan, streak, total check-in.
- **Tetes air (poin):** tugas +5, sesi fokus +10, check-in +5, target mingguan +30. Dihitung ulang dari data nyata (membatalkan centang = tetesnya hilang). Tugas/sesi sebelum fitur ini ada tidak dihitung mundur.
- **Target mingguan:** 50/70/90% dari jadwal check-in minggu itu, minimal 3.
- **Tanaman konsistensi** (pot di depan jendela; klik → kebun): kecambah (0) → tanaman kecil (60) → tumbuh (220) → dewasa berbunga (500 tetes). Tidak pernah mengecil; setelah 3 hari tanpa kegiatan hanya tampak "sedikit haus", pulih dengan satu kegiatan.
- **Kucing:** reaksi kecil saat check-in, perayaan konfeti saat target mingguan tercapai, ajakan main setelah sesi fokus ke-3 dan ke-6 hari itu.

## Sistem produktivitas (Phase 4)

| Fitur | Isi |
|---|---|
| **Tugas** (kartu to-do + panel *Tasks*) | buat, ubah, hapus, centang; kategori Kerja/Pribadi/Belajar/Kreatif/Penting; prioritas Rendah/Sedang/Tinggi; tenggat (hari ini/besok/tanggal); cari, filter (status, kategori, prioritas), urutkan (otomatis, tenggat, prioritas, terbaru, nama); progress otomatis |
| **Kalender** | bulan sebelum/berikut, tombol *hari ini*, pilih tanggal → agenda hari itu di bawahnya; penanda acara (titik biru) & tenggat (belah ketupat merah); tambah cepat “09:30 rapat tim”; klik ganda tanggal = planner |
| **Planner harian** (sidebar *Calendar*, pil tanggal) | jadwal berbasis jam dengan garis “sekarang”, acara seharian, tambah/ubah/hapus; tugas prioritas; tenggat 7 hari ke depan; catatan harian (sama dengan jurnal) |
| **Pomodoro** | 25/5/15 menit + durasi kustom; Start, Pause, Resume, Reset, Skip; siklus 4 sesi → istirahat panjang; cincin progres; sesi & waktu fokus hari ini, total; riwayat sesi; lonceng + notifikasi Windows saat selesai |
| **Catatan tempel** (sidebar *Notes*) | buat, ubah, hapus, 6 warna (kuning, pink, biru, hijau, krem, oranye), sematkan (selalu di atas), cari, geser di papan, tersimpan otomatis |
| **Ringkasan harian** (klik jam) | tugas selesai hari ini & sisa, sesi & durasi fokus, yang akan datang (jadwal + tenggat 3 hari), pratinjau kebiasaan (menunggu fase Habits) |

**Timer akurat:** waktu selalu dihitung dari timestamp (`endAt − sekarang`), bukan dikurangi tiap detik. Status timer disimpan, jadi sesi tetap berjalan walau aplikasi ditutup-buka, dan ditutup tepat pada waktu selesainya.

**Saling terhubung:** tenggat tugas → penanda kalender, planner & ringkasan; tugas dicentang → progress & reaksi kucing; Pomodoro → riwayat fokus & ringkasan; agenda hari ini tampil di kartu kalender papan. Data lama (Phase 1–3) dimigrasikan otomatis.

**Pintasan:** `electron . --open=tasks|planner|timer|notes|overview|settings|cat|habits|kebun` membuka panel itu saat start. Mode `--capture` memakai profil sementara (tidak menyentuh data asli); `--seed=file.json` mengisi data contoh.

## Kucing pendamping (Phase 3)

**Mochi**, kucing oranye tabby bergaya stiker (bisa diganti nama & warna bulu: oranye, krem, abu-abu, hitam).

- **Pose:** duduk/idle (bernapas, berkedip, ekor bergoyang), melihat ke kamu, berjalan, tidur, peregangan, menjilat bulu, bermain benang, makan, senang, sedih.
- **Interaksi:** klik kucing = mengelus + menu cepat (makan · main · status). Klik keranjang = panel status: nama, warna bulu, tempat istirahat (keranjang / dekat sticky notes / dekat timer / ambang jendela), izin jalan-jalan sendiri.
- **Status:** Kenyang, Senang, Energi — turun pelan per jam, punya batas bawah. Tidak pernah sakit, kabur, atau "menghukum" kalau aplikasi lama tidak dibuka (hitungan offline dibatasi 12 jam).
- **Kepribadian:** sesekali jalan-jalan di bawah papan, nangkring di sticky note, duduk dekat timer atau jendela, gelembung bicara acak maks. 1× per 90 detik.
- **Teman produktif:** fokus dimulai → jalan ke timer ("aku temani ya!") lalu tertidur; istirahat pendek → mengajak main; istirahat panjang → mode tidur; tugas dicentang → reaksi senang; sesi selesai → "kerja bagus!".
- **Ringan:** animasi ala sprite (`steps()`, ±8–12 fps) di SVG kecil yang punya layer sendiri; perpindahan pakai transform.

**Tata letak** (tombol *Layout* di sidebar atau Settings): Simpan susunan · Pulihkan tersimpan · Urungkan (juga Ctrl+Z) · Reset ke default.

**Sidebar:** Home, Tasks, Calendar, Notes menyorot widgetnya; Settings membuka pengaturan; Habits belum tersedia.

Posisi disimpan dalam satuan kanvas 1920×1080, jadi tetap konsisten di resolusi berapa pun. Data tersimpan di localStorage (akan disempurnakan di Phase 6).
