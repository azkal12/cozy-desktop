# Kendala yang Belum Terselesaikan — Cozy Desktop 1.1.0

## Perlu dicoba manual oleh pengguna
1. **"Mulai bersama Windows"** belum dinyalakan dalam pengujian otomatis, karena akan menulis ke registry Windows
   yang sungguhan. Cara mencoba:
   - Nyalakan di Settings → Jendela, lalu log out dan log in.
   - Untuk mematikannya, matikan lagi switch yang sama.
2. **Menyeret jendela** lewat strip tipis di tepi atas, dan **klik kanan ikon tray** (menu Buka / Selalu di atas /
   Keluar), belum diuji dengan mouse sungguhan. Lihat FITUR-TERUJI.md.
3. **Restart komputer** tidak diuji secara fisik. Yang diuji adalah aplikasi dimatikan paksa. Database ditulis
   dengan `synchronous=FULL`, jadi data yang sudah tersimpan seharusnya bertahan saat listrik padam.

## Wallpaper (Phase 8)
- **Klik dan ketik sungguhan lewat Lively** belum diuji, karena saya tidak mengambil alih mouse dan keyboard
  pengguna. Checklist 2 menit ada di docs/WALLPAPER.md. Semua interaksi sudah diuji di host tiruan Lively
  dengan event mouse sungguhan (CDP).
- **Wallpaper butuh aplikasi berjalan** (boleh di tray), karena Lively tidak menyimpan storage web. Tanpa
  "mulai bersama Windows + mulai di tray", wallpaper menampilkan "Menunggu Cozy Desktop…" setelah komputer
  menyala, sampai aplikasi dibuka.
- **Ikon desktop** menutupi bagian kiri papan dan menangkap klik di posisinya.
- Perintah `setwp` Lively versi Store tidak berfungsi; aplikasi memakai library dan layout Lively sebagai gantinya
  (Lively dimulai ulang sebentar).
- Penulisan bersamaan dari jendela dan wallpaper pada kunci yang sama dalam ±0,3 detik: yang terakhir menang.
- Restart Windows sungguhan tidak dilakukan (hanya disimulasikan).
- Saat terlihat, wallpaper memakai ±0,9% CPU total dan ±520 MB RAM (proses WebView2 milik Lively).
  Pilih Animasi "Hemat" atau "Minimal" di Lively untuk lebih hemat.

## Keterbatasan yang diketahui
4. **Tidak ditandatangani (code signing).** Windows SmartScreen akan memperingatkan saat installer pertama kali
   dibuka ("Info lainnya → Tetap jalankan"). Menghilangkannya butuh sertifikat code-signing berbayar.
5. **Exe portable satu-file lambat dibuka (10–50 detik)**, karena mengekstrak ±300 MB ke folder sementara setiap
   kali dijalankan. Untuk penggunaan harian, pakai installer atau `Cozy-Desktop-1.1.0-win-x64.zip`
   (cukup diekstrak sekali).
6. **RAM ±450 MB** (semua proses Electron/Chromium). CPU sangat rendah, tetapi Electron memang lebih boros RAM
   daripada aplikasi native. Tauri bisa lebih hemat, tetapi berarti menulis ulang proses utama, database, dan
   jembatan data. Itu tidak sebanding untuk komputer 16 GB.
7. **Ukuran installer 114 MB**, karena berisi runtime Chromium. Kode aplikasinya sendiri hanya 1,3 MB.
8. **Pojok kanan atas**: tombol minimize, maximize, dan tutup Windows menempel di atas papan dan menutupi sedikit
   gagang radio timer pada beberapa ukuran jendela. Ini disengaja sejak desain awal (tanpa title bar), dan
   widget tetap bisa dipakai.
9. **Tidak ada pembaruan otomatis.** Versi baru dipasang dengan menjalankan installer baru; data tetap aman.
10. **Font hanya subset Latin** (Indonesia/Inggris). Huruf non-Latin seperti Arab atau Jepang tampil dengan font
    sistem.
11. **Urungkan (Ctrl+Z)** hanya berlaku selama aplikasi terbuka. Posisi widget sendiri selalu tersimpan.
12. **Angka gamifikasi** (tetes per kegiatan, target mingguan 70%, tahap tanaman 0/60/220/500) dipilih tanpa riset
    pengguna dan mungkin perlu disesuaikan setelah dipakai beberapa minggu.
13. **Suara suasana** disintesis sederhana (tanpa file audio), jadi kualitasnya "cukup", bukan rekaman alam.
14. **Folder proyek belum berupa repositori Git.** Source code lengkap ada di folder proyek dan di
    `Cozy-Desktop-1.1.0-source.zip`.
15. Saat jendela tertutup jendela lain, Windows menghentikan rendering. Panel yang ditutup tepat saat itu baru
    menyelesaikan animasinya ketika jendela terlihat lagi. Ini perilaku normal Chromium dan hemat daya.

## Catatan untuk pengembangan lanjutan
- Jika dependensi diperbarui, jalankan lagi `npm run test:qa` dan `npm run test:e2e` pada build terpaket
  (`COZY_EXE=release\win-unpacked\Cozy Desktop.exe`).
- npm 11 tidak menjalankan skrip instalasi dependensi. Skrip `postinstall` proyek (`scripts/ensure-electron.js`)
  memastikan binary Electron terunduh.
