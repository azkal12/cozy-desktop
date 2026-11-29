# Cozy Desktop sebagai Wallpaper Interaktif (Lively) — v1.1.0

Cozy Desktop sekarang bisa dijalankan dengan dua cara, memakai tampilan, logika, dan **data yang sama**:

1. **Aplikasi standalone.** Jendela biasa, sama seperti sebelumnya.
2. **Wallpaper interaktif.** Papan yang sama ditampilkan di belakang ikon desktop oleh
   [Lively Wallpaper](https://www.rocksdanister.com/lively/).

## Cara pasang
1. Pasang **Cozy Desktop 1.1.0** (`Cozy-Desktop-Setup-1.1.0.exe`) dan **Lively Wallpaper** (Microsoft Store, gratis).
   Buka Lively sekali.
2. Di Cozy Desktop, buka **Settings → Wallpaper**, lalu nyalakan **"nyalakan jembatan data untuk wallpaper"**.
3. Klik **Siapkan folder wallpaper**. Aplikasi membuat `Documents\Cozy Desktop Wallpaper` dan
   `Documents\Cozy-Desktop-Wallpaper.zip`, yang sudah berisi kunci ke datamu.
4. Klik **Pasang & jadikan wallpaper**. Lively ditutup sebentar, lalu dibuka lagi dengan Cozy Desktop sebagai wallpaper
   layar utama. Cara lain: seret file `.zip` ke jendela Lively.
5. **Keyboard:** di Lively, buka **Settings → Wallpaper → Input**, lalu nyalakan **Keyboard**. Mouse sudah menyala secara default.
   Tanpa ini, wallpaper tetap bisa diklik, tetapi tidak bisa dipakai mengetik.
6. **Supaya wallpaper siap setelah komputer menyala:** di Cozy Desktop, buka **Settings → Jendela**, lalu nyalakan
   **mulai bersama Windows** dan **mulai diam-diam di tray**. Opsi ini mati sampai kamu menyalakannya sendiri.

Folder umum `release\cozy-desktop-wallpaper\` (atau `Cozy-Desktop-Wallpaper-1.1.0.zip`) belum berisi kunci. Setelah
diimpor ke Lively, wallpaper menampilkan permintaan izin. Klik **Izinkan** di jendela Cozy Desktop
(Settings → Wallpaper). Kunci kemudian disimpan di folder wallpaper tersebut di library Lively.

## Arsitektur data
```
 ┌───────────────────────────┐        IPC (preload)         ┌───────────────────────────────┐
 │ Jendela aplikasi (React)  │ ───────────────────────────► │ Proses utama Cozy Desktop     │
 └───────────────────────────┘ ◄── perubahan dari wallpaper │  • SQLite: %APPDATA%\         │
                                                            │    cozy-desktop\cozy.db       │
 ┌───────────────────────────┐   HTTP 127.0.0.1:47821       │  • jembatan wallpaper         │
 │ Wallpaper di Lively       │ ───────────────────────────► │    (hanya lokal + kunci)      │
 │ (React yang sama,WebView2)│ ◄── Server-Sent Events ───── │  • tray, tanpa jendela        │
 └───────────────────────────┘                              └───────────────────────────────┘
```
- **Mengapa jembatan?** Web player Lively hanya memakai cache memori. Log Lively menunjukkan folder data browser
  baru di `Temp\Lively Wallpaper\CEF\<acak>` setiap kali dibuka, jadi localStorage di wallpaper **hilang setiap
  Lively ditutup**. Karena itu wallpaper tidak menyimpan apa pun sendiri. Semuanya masuk ke database SQLite yang
  sama dengan jendela aplikasi.
- **Sinkron dua arah:** perubahan di wallpaper dikirim ke jembatan, lalu ditulis ke SQLite dalam satu transaksi.
  Jendela aplikasi diberi tahu lewat IPC. Perubahan di jendela aplikasi dikirim ke wallpaper lewat
  Server-Sent Events. Konflik diselesaikan per kunci: penulisan terakhir yang menang. Perubahan lokal yang
  belum tersimpan tidak pernah ditimpa.
- **Aplikasi tidak berjalan:** wallpaper menampilkan kartu "Menunggu Cozy Desktop…" dan mencoba lagi setiap
  3 detik. Ia **tidak** memakai storage sementara diam-diam. Jika aplikasi tertutup saat wallpaper sedang dipakai,
  muncul pesan "Gagal menyimpan — mencoba lagi". Perubahannya disimpan begitu aplikasi kembali; setelah
  tersambung lagi, wallpaper juga menyusul perubahan yang terjadi selama terputus.
- **Keamanan:**
  - jembatan hanya mendengarkan di `127.0.0.1`;
  - setiap permintaan data butuh kunci rahasia 48 karakter (`%APPDATA%\cozy-desktop\bridge.json`);
  - header Host diperiksa (perlindungan DNS-rebinding);
  - CORS hanya untuk halaman lokal: `file://` dan host virtual Lively `https://<hash>.localhost`;
  - kunci hanya ditulis ke folder wallpaper yang dibuat oleh aplikasi, atau yang diizinkan pengguna.
- **Pomodoro:** dihitung dari timestamp yang sama. Sesi yang diselesaikan oleh jendela dan wallpaper sekaligus
  tetap tercatat sekali (ID sesi deterministik).
- **Tidak ikut sinkron:** pengaturan khusus wallpaper dari Lively (tampilkan kucing, animasi, suara, ruang
  taskbar). Lively menyimpannya sendiri per layar.

## Pengaturan di Lively (Customise)
| Properti | Fungsi |
|---|---|
| Tema papan / Suasana | "ikuti aplikasi" atau pilih langsung. Hanya diterapkan saat **diubah** di Lively, jadi pilihan di aplikasi tidak tertimpa saat wallpaper dimuat ulang. |
| Tampilkan kucing | menampilkan atau menyembunyikan kucing |
| Animasi | Penuh, Hemat (hanya kucing yang bergerak), atau Minimal (diam) |
| Suara | suara suasana dan lonceng timer. **Mati secara default.** |
| Ruang untuk taskbar | papan tidak tertutup taskbar (default 48 px) |
| Buka Cozy Desktop | membuka jendela aplikasi |

Settings di dalam papan tetap tersedia di wallpaper. Tab Jendela dan Wallpaper disembunyikan di sana karena tidak
berlaku. Ekspor, impor, dan pemulihan backup dilakukan di jendela aplikasi.

## Perilaku saat tidak terlihat
- `LivelyInfo.json` memuat `"Arguments": "--pause-event true"`, sehingga Lively memanggil
  `livelyWallpaperPlaybackChanged` saat menjeda wallpaper (misalnya saat game layar penuh berjalan atau jendela
  menutupi desktop). Saat itu semua animasi CSS berhenti dan kucing tidur.
- Setelah 5 menit tanpa gerakan mouse di desktop, wallpaper juga masuk mode tenang.
- Jam dan Pomodoro memakai waktu sistem, jadi tetap tepat setelah jeda. Selisih terukur ≤ 0,2 detik.

## Hasil performa (Windows 11, Ryzen 5 5500GT + Radeon terintegrasi, 1920×1080)

**Di Lively sungguhan** (Lively.Player.WebView2 beserta proses WebView2-nya):

| Kondisi | CPU | RAM (private) |
|---|---|---|
| Wallpaper terlihat, kucing aktif, sebelum optimasi | 30% dari satu core | 603 MB |
| Wallpaper terlihat, kucing aktif, **setelah optimasi** | **10,5% dari satu core = 0,87% CPU total** | 523 MB |
| Bawaan Lively: dijeda saat jendela menutupi desktop | **1,5% dari satu core = 0,13% CPU total** | 409 MB |
| Companion Cozy Desktop di tray (tanpa jendela) | ±0% | ±100 MB |

**Per level animasi** (host uji, semua proses, 1080p):

| Level | CPU dari satu core |
|---|---|
| Penuh | 7,3% |
| Hemat | 3,3% |
| Minimal | 0,1% |
| Dijeda | 0,4% |

Main thread halaman: 0,8–1,7% saat terlihat, 0,06–0,08% saat dijeda. JS heap 5–6 MB.

**Optimasi yang dilakukan:**
- Semua animasi sprite kucing melangkah di **satu grid waktu yang sama**: 200 ms saat diam, 100 ms saat aktif.
- Gerak jalan kucing memakai 20 fps bertahap, bukan 60 fps.
- Hujan dan bintang di jendela memakai animasi bertahap.
- Hanya font WOFF2 yang disertakan, dan font disematkan sehingga tidak ada pemuatan file.
- Saat dijeda, tidak ada animasi yang berjalan.

## Batasan
- **Wallpaper butuh aplikasi Cozy Desktop berjalan** (boleh di tray). Ini karena keterbatasan penyimpanan Lively,
  bukan pilihan desain. Nyalakan "mulai bersama Windows + mulai di tray" agar otomatis.
- **Keyboard** baru bekerja setelah diaktifkan di Lively. Pintasan F11 dan pengaturan jendela tidak berlaku di wallpaper.
- **Ikon desktop** berada di atas wallpaper dan menangkap klik di posisinya. Sidebar papan ada di sisi kiri.
  Pindahkan ikon, atau sembunyikan lewat klik kanan desktop → View → Show desktop icons.
- **Notifikasi Windows** untuk Pomodoro hanya dikirim oleh aplikasi saat jendelanya terbuka. Wallpaper hanya
  menampilkan status selesai, ditambah lonceng jika Suara dinyalakan.
- Jika dua tampilan mengubah **kunci data yang sama** dalam ±0,3 detik (misalnya menambah tugas di jendela dan di
  wallpaper pada saat bersamaan), yang terakhir menang dan salah satu tambahan bisa hilang. Dalam pemakaian
  normal hal ini sangat jarang.
- Perintah baris-perintah Lively (`setwp`) tidak diproses oleh Lively versi Store. Karena itu tombol
  "Pasang & jadikan wallpaper" memakai library dan `WallpaperLayout.json` milik Lively, lalu memulai ulang Lively.
- Multi-monitor: tombol otomatis hanya memasang di layar utama. Untuk layar lain, pilih wallpaper di Lively.

## Checklist uji manual: mouse & keyboard di wallpaper (±2 menit)
Klik dan ketik sungguhan yang diteruskan Lively tidak bisa diotomasi tanpa mengambil alih mouse.
Tekan **Win+D** untuk melihat desktop, lalu coba:
1. Klik **centang** salah satu tugas di kartu To-do. Tugas tercoret, dan kucing bereaksi.
2. Klik **Start** di radio timer, lalu **Jeda**.
3. **Seret** kartu kutipan ke tempat kosong.
4. **Klik kucing**, pilih **makan**, lalu **main**.
5. Klik **Tasks** di sidebar, ketik tugas baru, lalu Enter. Ini butuh Keyboard menyala di Lively.
6. Buka jendela Cozy Desktop dari tray. Semua perubahan di atas juga ada di sana.
7. Kalau ada langkah yang tidak berjalan, catat nomornya. Langkah 1–4 (mouse) dan langkah 5 (keyboard)
   memakai jalur Lively yang berbeda.
