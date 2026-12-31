# graph-sync

Python 3.11+ dan Git diperlukan. Jalankan dari folder Rakitin di PowerShell.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r graph-sync/requirements.txt
$python = (Resolve-Path .venv\Scripts\python.exe).Path
$sync = (Resolve-Path graph-sync\rakitin.py).Path
```

Di macOS atau Linux gunakan path absolut ke `.venv/bin/python` dan `graph-sync/rakitin.py`.

## Siapkan dokumen project

Setelah menyiapkan `$python` dan `$sync` di atas, pindah ke repo Git tujuan dalam sesi PowerShell yang sama. Jalankan perintah berikut dari root atau subfolder repo.

```powershell
& $python $sync init
```

Perintah ini bisa dijalankan sebelum ada commit atau remote. File baru dibuat di root repo sebagai `AGENTS.md`, `docs/STATUS.md` dan `docs/DECISIONS.md`. Kalau STATUS atau DECISIONS sudah ada di root, file itu mendapat prioritas seperti saat membuat snapshot. File yang sudah ada, termasuk file kosong, tetap utuh. File yang dihapus tetapi masih tercatat di index Git atau HEAD juga dilewati.

Kalau aturan Graphify di AGENTS.md belum terdeteksi, baca usulan di terminal dan pilih sendiri yang cocok. Tidak ada aturan yang ditambahkan otomatis ke file lama. Kalau lokasi tujuan berupa tautan atau junction, periksa jalurnya dulu.

Isi deskripsi, cara menjalankan, progres dan langkah berikutnya di STATUS.md. Catat keputusan yang sudah disetujui beserta alasannya di DECISIONS.md, mulai dari D-001. Periksa perubahan dengan `git status` dan baca dokumen sebelum commit. Hindari isi rahasia karena STATUS dan DECISIONS ikut dalam snapshot. Perintah init tidak melakukan staging, commit, memasang hook atau mengirim data.

## Hubungkan dan sinkronkan project

1. Terapkan `database/004-graphs.sql` lalu `database/005-positions.sql` setelah skema statistik. Pastikan collector sudah mengenali repo lewat origin GitHub.
2. Buat dua kunci acak berbeda, masing-masing minimal 32 karakter. Simpan `GRAPH_SYNC_KEY` dan `BACKUP_SYNC_KEY` di environment server dan di `.env` lokal Rakitin. Jangan taruh di repo yang dilacak. Set `RAKITIN_URL` di laptop ke URL HTTPS dashboard. Untuk lokal pakai `http://127.0.0.1:3105` dengan `npm run start -- -H 127.0.0.1 -p 3105` setelah build.
3. Buka folder project yang dipilih di shell yang sama. Jalankan `& $python $sync connect`. Snapshot HEAD dikirim dulu. Jika berhasil, hook post-commit, post-merge dan post-rewrite dipasang. Hook lama tetap dijalankan dari file berakhiran .before-rakitin. Instalasi menolak hook Graphify ganda dan direktori hook bersama di luar Git.
4. `& $python $sync measure` mengukur HEAD tanpa mengirim. `& $python $sync sync` mengirim ulang antrean dan HEAD. Jika origin berubah, periksa antrean di direktori Git sebelum menghubungkan ulang. Kiriman tertunda diproses lagi pada pemicu berikutnya.
5. `& $python $sync backup` mengecek jadwal. Tambahkan `--force` untuk mengunduh sekarang. `& $python $sync schedule` mendaftarkan Rakitin-WeeklyBackup di Windows sekali saja. Cek harian pukul 09.00 waktu laptop dan saat laptop aktif kembali, unduh bila sudah tujuh hari. Untuk macOS/Linux jadwalkan perintah backup harian via launchd/cron dengan path absolut. Jika server lokal menolak koneksi, gunakan exporter Node lokal dengan DATABASE_URL. Untuk HTTPS yang gagal, tunggu percobaan berikutnya. Arsip di Documents/Rakitin/backups bisa memuat data privat dan tidak terenkripsi.

## Rekonstruksi riwayat project lama

Di repo tujuan, cek SHA yang akan diproses dengan `& $python $sync history --dry-run`. Perintah ini hanya membaca daftar commit lokal. Periksa juga isi dokumen lama sebelum mengirim, termasuk informasi yang sudah dihapus dari versi terbaru.

Untuk mengisi riwayat dashboard, gunakan konfigurasi yang sama dengan `connect`, lalu jalankan dari repo tujuan.

```powershell
& $python $sync history
```

Secara default, sampai 50 commit dipilih merata dari yang tertua sampai HEAD mengikuti orang tua pertama tiap merge (`--first-parent`). Hanya commit yang tersedia di laptop yang bisa dipilih. Gunakan `--limit 10` untuk memilih sampai sepuluh commit atau `--limit 1` untuk HEAD saja. Opsi ini juga berlaku bersama `--dry-run`.

Setiap SHA diproses di worktree sementara dengan `graphify update . --history --force`. Riwayat Graphify untuk rekonstruksi terpisah dari antrean dan history.json milik hook. Kiriman hanya berupa snapshot terkompresi tiap commit. Dashboard mempertahankan snapshot yang sudah ada untuk SHA yang sama.

Kalau proses berhenti, periksa SHA terakhir dan pesan kesalahan lalu jalankan ulang perintah yang sama. Commit yang berhasil sebelumnya tetap tersimpan. Selisih antar-snapshot terpilih bisa mencakup lebih dari satu commit.

## Batas

Graphify 0.9.136 memproses commit di worktree terpisah. Antrean SHA dan history.json disimpan di direktori Git di bawah rakitin/. Repo dengan symlink atau graphify-out terlacak ditolak. Snapshot skema 1 memuat node, garis terarah, dokumen Markdown terpilih dan daftar dependensi dari manifest root. Field internal, isi file sumber, skrip paket dan file dotenv tidak disalin. Periksa isi dokumen sebelum menghubungkan repo. Penyaringan blok kode dan pola rahasia tidak menjamin semua informasi sensitif di prosa terdeteksi.

POST /api/sync/graph menerima maksimal 16 bagian masing-masing 3.000.000 byte. Bagian kedaluwarsa dibersihkan saat kiriman baru diproses setelah 24 jam. SHA-256, metadata, relasi dan batas 64 MiB setelah dekompresi diperiksa sebelum snapshot tersedia. Kombinasi ID repo dan SHA commit unik. GET /api/sync/backup memakai kunci berbeda. Kedua endpoint memakai Authorization Bearer.

Uji lokal dengan `& $python -m unittest discover -s graph-sync -v` di folder Rakitin.
