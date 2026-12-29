# graph-sync

Python 3.11+ dan Git diperlukan. Jalankan dari folder Rakitin di PowerShell.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r graph-sync/requirements.txt
$python = (Resolve-Path .venv\Scripts\python.exe).Path
$sync = (Resolve-Path graph-sync\rakitin.py).Path
```

Di macOS atau Linux gunakan path absolut ke `.venv/bin/python` dan `graph-sync/rakitin.py`.

1. Terapkan `database/004-graphs.sql` setelah skema statistik. Pastikan collector sudah mengenali repo lewat origin GitHub.
2. Buat dua kunci acak berbeda, masing-masing minimal 32 karakter. Simpan `GRAPH_SYNC_KEY` dan `BACKUP_SYNC_KEY` di environment server dan di `.env` lokal Rakitin. Jangan taruh di repo yang dilacak. Set `RAKITIN_URL` di laptop ke URL HTTPS dashboard. Untuk lokal pakai `http://127.0.0.1:3105` dengan `npm run start -- -H 127.0.0.1 -p 3105` setelah build.
3. Buka folder project yang dipilih di shell yang sama. Jalankan `& $python $sync connect`. Snapshot HEAD dikirim dulu. Jika berhasil, hook post-commit, post-merge dan post-rewrite dipasang. Hook lama tetap dijalankan dari file berakhiran .before-rakitin. Instalasi menolak hook Graphify ganda dan direktori hook bersama di luar Git.
4. `& $python $sync measure` mengukur HEAD tanpa mengirim. `& $python $sync sync` mengirim ulang antrean dan HEAD. Jika origin berubah, periksa antrean di direktori Git sebelum menghubungkan ulang. Kiriman tertunda diproses lagi pada pemicu berikutnya.
5. `& $python $sync backup` mengecek jadwal. Tambahkan `--force` untuk mengunduh sekarang. `& $python $sync schedule` mendaftarkan Rakitin-WeeklyBackup di Windows sekali saja. Cek harian pukul 09.00 waktu laptop dan saat laptop aktif kembali, unduh bila sudah tujuh hari. Untuk macOS/Linux jadwalkan perintah backup harian via launchd/cron dengan path absolut. Jika server lokal menolak koneksi, gunakan exporter Node lokal dengan DATABASE_URL. Untuk HTTPS yang gagal, tunggu percobaan berikutnya. Arsip di Documents/Rakitin/backups bisa memuat data privat dan tidak terenkripsi.

## Batas

Graphify 0.9.136 memproses commit di worktree terpisah. Antrean SHA dan history.json disimpan di direktori Git di bawah rakitin/. Repo dengan symlink atau graphify-out terlacak ditolak. Snapshot skema 1 memuat node, garis terarah, dokumen Markdown terpilih dan daftar dependensi dari manifest root. Field internal, isi file sumber, skrip paket dan file dotenv tidak disalin. Periksa isi dokumen sebelum menghubungkan repo. Penyaringan blok kode dan pola rahasia tidak menjamin semua informasi sensitif di prosa terdeteksi.

POST /api/sync/graph menerima maksimal 16 bagian masing-masing 3.000.000 byte. Bagian kedaluwarsa dibersihkan saat kiriman baru diproses setelah 24 jam. SHA-256, metadata, relasi dan batas 64 MiB setelah dekompresi diperiksa sebelum snapshot tersedia. Kombinasi ID repo dan SHA commit unik. GET /api/sync/backup memakai kunci berbeda. Kedua endpoint memakai Authorization Bearer.

Uji lokal dengan `& $python -m unittest discover -s graph-sync -v` di folder Rakitin.
