# Cozy Desktop — wallpaper interaktif untuk Lively

Papan scrapbook Cozy Desktop (to-do, kalender, Pomodoro, catatan, kebiasaan, kucing) sebagai
**wallpaper Windows** di belakang ikon desktop, dengan host [Lively Wallpaper](https://www.rocksdanister.com/lively/).

## Penting: wallpaper ini butuh aplikasi Cozy Desktop
Lively menghapus semua penyimpanan web setiap kali ditutup, sehingga wallpaper **tidak menyimpan data
sendiri**. Ia memakai database aplikasi Cozy Desktop lewat jembatan lokal (`127.0.0.1:47821`, hanya dari
komputer ini, dengan kunci rahasia). Jendela aplikasi dan wallpaper memakai data yang sama dan saling
sinkron langsung.

## Cara pasang (disarankan)
1. Pasang **Cozy Desktop** (installer) dan **Lively Wallpaper** (Microsoft Store, gratis).
2. Di Cozy Desktop: **Settings → Wallpaper → nyalakan "Mode wallpaper"**.
3. Klik **Siapkan folder wallpaper**. Aplikasi membuat `Documents\Cozy Desktop Wallpaper` dan
   `Documents\Cozy-Desktop-Wallpaper.zip`, yang sudah tersambung ke datamu.
4. Klik **Pasang ke Lively**, atau seret file `.zip` itu ke jendela Lively.
5. Di Lively → **Settings → Wallpaper → Input**: input **Mouse** sudah menyala secara default; nyalakan juga
   **Keyboard** supaya bisa mengetik tugas dan catatan di wallpaper.
6. Supaya wallpaper selalu siap setelah komputer menyala: di Cozy Desktop → **Settings → Jendela**, nyalakan
   **mulai bersama Windows** dan **mulai diam-diam di tray**.

## Memakai folder ini langsung (tanpa langkah 3)
Folder ini belum berisi kunci. Saat pertama tampil, wallpaper meminta izin. Buka jendela Cozy Desktop, lalu
klik **Izinkan** (Settings → Wallpaper). Kunci kemudian ditulis ke `bridge-config.js` di folder wallpaper,
dan wallpaper tersambung.

## Pengaturan di Lively (ikon ⚙ "Customise")
| Pengaturan | Fungsi |
|---|---|
| Tema papan / Suasana | "ikuti aplikasi" atau pilih langsung. Nilainya sama dengan Settings di aplikasi. |
| Tampilkan kucing | menampilkan atau menyembunyikan kucing di wallpaper |
| Animasi | Penuh / Hemat (hanya kucing bergerak) / Minimal (diam) |
| Suara | suara suasana dan lonceng timer. Mati secara default. |
| Ruang untuk taskbar | jarak bawah supaya papan tidak tertutup taskbar |
| Buka Cozy Desktop | membuka jendela aplikasi |

## Isi folder
`index.html`, `assets/wallpaper.js`, `assets/wallpaper.css` (font sudah disematkan, tanpa internet),
`LivelyInfo.json`, `LivelyProperties.json`, `cozy-wallpaper.json` (penanda), `thumbnail.jpg`, `preview.jpg`,
dan `bridge-config.js` (kunci; jangan dibagikan).
