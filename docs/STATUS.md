# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-29
**Tahap sekarang:** Tahap 4 selesai lokal, menunggu tinjauan pemilik.

## Udah jadi

Detail Project tersedia lewat kedua daftar di Home. Statistik dari Neon, commit, struktur folder, dependensi dan README dari GitHub. Uji Chrome pada tiga repo publik menghasilkan kombinasi Next.js dengan Socket.IO, Next.js dengan PostgreSQL, serta Astro dengan Tailwind CSS. File asal ditautkan ke commit yang diperiksa. Lebar 320, 390, 820 dan 1440 px tidak meluber. Screenshot di tmp/detail-1440.png dan tmp/detail-390.png.

Build dan 44 tes lulus. Pada build lokal, data uji di tabel sementara Neon menghasilkan HTTP 404 yang sama untuk repo privat, verifikasi berumur 49 jam dan nama yang tidak terdaftar. Penarikan privat tetap ditunda sesuai D-042.

Cron /api/cron/collect aktif dengan jadwal 0 1 * * * UTC. Pada 29 Desember 2026, log request Vercel mencatat HTTP 204 pukul 08.21.55 WIB dan Neon mencatat kedua metrik berhasil pukul 08.22.06–08.22.54 WIB. Pemilik menyetujui Home adaptif.

Home memakai data asli Neon dan profil publik GitHub. Migrasi 002-owner.sql dan 003-colors.sql sudah diterapkan di Neon dengan izin pemilik. Build, TypeScript dan 28 tes lulus termasuk isolasi data private dan batas 48 jam. Chrome lokal diuji pada 320, 390, 820, 1280 dan 1440 px. Filter, pencarian, urutan, login sementara, download backup dan logout berhasil. Angka Home cocok dengan Neon. Tangkapan layar lokal ada di tmp/ dan diabaikan Git.

Collector laptop ke Neon berjalan untuk repo public milik sendiri tanpa fork (D-042). Baris nol keliru sudah dibersihkan sesuai D-043. Dua penarikan ulang berhasil tanpa perubahan jumlah baris atau total. Semua 28 angka harian satu repo cocok dengan halaman Traffic GitHub untuk 14–27 Desember 2026.

Build Next.js, TypeScript dan 16 tes lulus termasuk tes PostgreSQL dengan RAKITIN_TEST_URL dan tabel sementara yang di-rollback. Uji HTTP build production lokal menghasilkan 401 untuk secret salah atau kosong, 405 untuk HEAD/POST, 409 saat terkunci, dan 204 untuk penarikan asli ke Neon. Jalur owner-open melewati data yang masih segar.

Backup pertama di luar repo cocok dengan empat tabel sumber. Restore dengan --verify-only di database Neon terpisah cocok per baris. Uji duplikat gagal sesuai harapan dan rollback terverifikasi. Database uji tetap kosong. Panduan di DATA.md. Aturan pemilihan skill dan sub-agent ada di AGENTS.md.

## Langkah berikutnya

Bahas Tahap 5a setelah pemilik menyetujui hasil Tahap 4. Tombol graph dan paket konteks hanya tampil untuk pemilik dan belum aktif. Backup masih manual. Hanya pemilik yang push ke GitHub. Push ke main memicu deployment production.

Pemilik perlu menetapkan sandi lewat npm run password, restart server lokal dan memasang OWNER_PASSWORD_HASH sebagai secret production sebelum rilis. Login ditutup ketika hash belum ada.

## Perlu ditanyain ke pemilik

- D-022 masih terbuka untuk repo kolaborasi. Belum ikut penarikan 2A.
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Detail memakai marked untuk membaca Markdown, React merender elemen terpilih tanpa HTML mentah dan gambar berupa tautan. Pengunjung memakai API GitHub anonim. Jika kuota habis atau koneksi gagal, statistik tetap tersedia sesuai verifikasi Neon. Batas per halaman 15 detik untuk GitHub, 2.000 folder, 16 manifest masing-masing 128 KiB, README 512 KiB. Deteksi berdasarkan pola dependensi yang dikenal, konfigurasi dinamis bisa terlewat.

Terapkan D-024 dan D-026 sesuai DATA.md dan UI.md atas arahan langsung mengerjakan UI. Warna disimpan per kelompok akses. Graph gabungan menunggu Tahap 5. Pakai SOURCE_REPO_URL untuk footer lokal atau metadata Git Vercel. Font lokal dari Fontsource.

Node 22.18+ dengan dukungan TypeScript bawaan, tanpa transpiler tambahan. Skema dibuat saat perintah pertama dijalankan. Setelah daftar public lengkap berhasil diterima, repo public lama yang hilang dari daftar ditandai arsip dan visibilitasnya jadi unknown. Riwayatnya tetap disimpan.

Restore membaca RESTORE_DATABASE_URL terpisah dan hanya menerima database kosong. Batas JSON 256 MiB berlaku saat export dan import. Mode --verify-only membatalkan transaksi setelah verifikasi.

Next.js App Router di app/ dari root repo. CRON_SECRET acak tersimpan di .env lokal yang diabaikan Git. Kunci transaksi terpisah dari transaksi per metrik.

## Ditemukan, belum dikerjain

Graphify lokal 0.9.133 menolak opsi `--history`. Pembaruan biasa berhasil tanpa menyimpan riwayat. Target graph-sync 0.9.136 sesuai DATA.md. Belum ada perubahan instalasi. Ukur snapshot di Tahap 5 dan bahas posisi node di Tahap 6.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
