# Panduan Backup & Restore

## Di mana data disimpan
| Lokasi | Isi |
|---|---|
| `%APPDATA%\cozy-desktop\cozy.db` | semua data (database SQLite lokal) |
| `%APPDATA%\cozy-desktop\backups\` | cadangan otomatis (.json) |
| `%APPDATA%\cozy-desktop\window-state.json` | ukuran & posisi jendela |

Ketik `%APPDATA%\cozy-desktop` di kolom alamat File Explorer untuk membukanya. Lokasi lengkap juga tertulis di
**Settings → Data & backup** dan **Settings → Jendela**.

## Simpan otomatis
- Setiap perubahan tersimpan ke database dalam ±0,3 detik, dan sekali lagi saat jendela ditutup atau diminimize.
- Data yang sudah tersimpan tetap ada walau aplikasi tertutup paksa atau listrik padam (SQLite WAL, `synchronous=FULL`).
- Jika penyimpanan gagal (mis. disk penuh), muncul pesan dan aplikasi mencoba lagi otomatis — perubahan tetap
  di memori sampai berhasil tersimpan.

## Cadangan otomatis
- **Harian**: satu kali sehari saat aplikasi dibuka, diambil *sebelum* pembaruan data apa pun berjalan. 14 terakhir disimpan.
- **Sebelum impor / sebelum pemulihan**: data saat itu disimpan tepat sebelum diganti. 12 terakhir disimpan.

## Ekspor backup (disarankan rutin, mis. seminggu sekali)
1. **Settings → Data & backup → Ekspor backup**.
2. Pilih lokasi (bawaan: Documents) → simpan file `cozy-backup-TANGGAL.json`.
3. Simpan salinannya di tempat lain (flashdisk, cloud pribadi).

## Impor backup
1. **Settings → Data & backup → Impor backup** → pilih file `.json`.
2. File diperiksa dulu. File rusak, bukan backup Cozy Desktop, dari versi aplikasi yang lebih baru, atau berisi
   data tidak valid **ditolak seluruhnya** dengan penjelasan — data sekarang tidak diubah sama sekali.
3. Jika valid, muncul ringkasan: isi backup vs data sekarang (jumlah tugas, agenda, catatan, kebiasaan,
   check-in, sesi fokus, jurnal) beserta peringatan bila ada (mis. data ganda yang dilewati).
4. Klik **Ya, impor backup**. Data sekarang otomatis disimpan sebagai cadangan "sebelum impor", lalu diganti,
   dan aplikasi memuat ulang.

## Pulihkan dari cadangan otomatis
**Settings → Data & backup → pulihkan dari cadangan otomatis** → pilih cadangan → **pulihkan…** → periksa
ringkasan → **Ya, pulihkan**. Salah memulihkan? Data sebelum pemulihan tersimpan sebagai "sebelum pemulihan" —
pulihkan yang itu.

## Pindah ke komputer baru
1. Di komputer lama: ekspor backup.
2. Di komputer baru: pasang Cozy Desktop → Settings → Data & backup → Impor backup.

## Isi backup
Format JSON berversi (`schema: 1`) dengan checksum:
`profile` (nama), `tasks`, `calendar` (acara), `planner` (catatan harian/jurnal), `notes`, `pomodoro` (riwayat,
durasi, preferensi), `habits` (daftar + riwayat check-in), `rewards`, `cat` (nama, karakter, status),
`layout` (posisi, ukuran, widget tersembunyi), `settings` (tema, suasana, format tanggal/jam, dll.).

**Tidak** ikut: ukuran jendela, pengaturan tray/selalu di atas, dan "mulai bersama Windows" — semuanya khusus
komputer tersebut.

## Jika database rusak
Aplikasi memeriksa database setiap kali dibuka. File yang rusak **tidak dihapus**, melainkan dipindahkan ke
`cozy.db.rusak-TANGGAL`, lalu aplikasi mulai dengan database baru dan memberi tahu kamu. Pulihkan isinya lewat
**Settings → Data & backup → pulihkan dari cadangan otomatis** (atau impor backup terakhirmu).
