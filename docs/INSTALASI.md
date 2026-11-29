# Instalasi Cozy Desktop 1.1.0

## Kebutuhan
- Windows 10 atau 11, 64-bit (dikembangkan & diuji di Windows 11).
- ±350 MB ruang disk. RAM: ±450 MB saat dipakai (semua proses digabung).
- Tidak butuh internet, akun, atau server.

## Cara 1 — Installer (disarankan)
1. Buka `Cozy-Desktop-Setup-1.1.0.exe`.
2. Jika muncul **"Windows melindungi PC Anda"** (SmartScreen): klik **Info lainnya → Tetap jalankan**.
   Peringatan ini muncul karena aplikasi belum ditandatangani sertifikat berbayar, bukan karena berbahaya.
3. Pilih folder instalasi (bawaan: `%LOCALAPPDATA%\Programs\Cozy Desktop`) → **Pasang**.
   Tidak perlu hak administrator.
4. Shortcut **Cozy Desktop** dibuat di Desktop dan Start Menu. Aplikasi langsung terbuka setelah selesai.

## Cara 2 — Portable (tanpa instalasi)
- Jalankan `Cozy-Desktop-Portable-1.1.0.exe` dari mana saja (mis. flashdisk).
- Membuka **lambat (10–50 detik)** karena ±300 MB diekstrak dulu ke folder sementara setiap kali dijalankan. Lebih baik: `Cozy-Desktop-1.1.0-win-x64.zip` — ekstrak sekali, lalu buka `Cozy Desktop.exe` (±2,5 detik).
- Data tetap disimpan di `%APPDATA%\cozy-desktop` (sama dengan versi installer).

## Cara 3 — Tanpa installer, tanpa ekstraksi
- Folder `win-unpacked\` berisi aplikasi siap jalan: klik dua kali `Cozy Desktop.exe`.

## Sebagai wallpaper desktop (Lively)
Lihat [WALLPAPER.md](WALLPAPER.md). Singkatnya: pasang Lively Wallpaper, lalu di Cozy Desktop buka
**Settings → Wallpaper**, nyalakan mode wallpaper, klik **Siapkan folder wallpaper**, lalu klik
**Pasang & jadikan wallpaper**.

## Pertama kali dibuka
- Jika sebelumnya memakai versi pengembangan (`Cozy Desktop.cmd`), semua data lama otomatis dipakai —
  semua cara menjalankan aplikasi memakai folder data yang sama, `%APPDATA%\cozy-desktop`.
- **Tutup dulu jendela Cozy Desktop versi lama** sebelum membuka versi baru (hanya satu jendela yang boleh
  memakai data pada satu waktu; membuka aplikasi kedua kalinya hanya memunculkan jendela yang sudah ada).

## Menghapus aplikasi
- **Settings Windows → Aplikasi → Aplikasi terinstal → Cozy Desktop → Copot**, atau jalankan
  `Uninstall Cozy Desktop.exe` di folder instalasi.
- **Data pribadi tidak ikut terhapus** (aman bila memasang ulang). Untuk menghapusnya juga, hapus folder
  `%APPDATA%\cozy-desktop` secara manual — sebaiknya ekspor backup dulu.
- Jika "Mulai bersama Windows" sedang aktif, matikan dulu di Settings → Jendela.

## Membangun dari source code
Butuh [Node.js](https://nodejs.org) 22 atau lebih baru.

```powershell
cd cozy-desktop
npm install
npm run dist          # build + installer + portable → folder release\
```

Perintah lain:

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server pengembangan Vite (http://localhost:5173) |
| `npm start` | build lalu buka aplikasi dari source |
| `npm run typecheck` | pemeriksaan TypeScript |
| `npm run test:e2e` | uji data: restart, crash, ekspor/impor, pemulihan, validasi, upgrade |
| `npm run test:qa` | uji QA lengkap (visual, produktivitas, kucing, jendela, timer, memori, CPU) |
| `npm run test:wallpaper` | uji wallpaper (host tiruan Lively, jembatan data, sinkron, properti, resolusi, performa) |
| `npm run build:wallpaper` | build wallpaper saja → `dist-wallpaper/` |
| `npm run icons` | membuat ulang ikon dari SVG |

Uji pada aplikasi hasil build: `$env:COZY_EXE = "release\win-unpacked\Cozy Desktop.exe"; npm run test:qa`.
Semua uji memakai profil sementara — data asli tidak pernah disentuh.
