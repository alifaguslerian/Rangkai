# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-28
**Tahap sekarang:** 2D sudah deploy production. Menunggu bukti cron berjalan otomatis.

## Udah jadi

Vercel Hobby production READY dari commit 0bdfa70 di main lewat integrasi GitHub. Cron /api/cron/collect aktif dengan jadwal 0 1 * * * UTC. Uji manual lewat Vercel pada 28 Desember 2026 pukul 16.34 WIB berhasil untuk kedua metrik semua repo yang dilacak di Neon. Halaman Home belum dibuat, jadi root masih 404.

Collector laptop ke Neon berjalan untuk repo public milik sendiri tanpa fork (D-042). Baris nol keliru sudah dibersihkan sesuai D-043. Dua penarikan ulang berhasil tanpa perubahan jumlah baris atau total. Semua 28 angka harian satu repo cocok dengan halaman Traffic GitHub untuk 14–27 Desember 2026.

Build Next.js, TypeScript dan 16 tes lulus termasuk tes PostgreSQL dengan RAKITIN_TEST_URL dan tabel sementara yang di-rollback. Uji HTTP build production lokal menghasilkan 401 untuk secret salah atau kosong, 405 untuk HEAD/POST, 409 saat terkunci, dan 204 untuk penarikan asli ke Neon. Jalur owner-open melewati data yang masih segar.

Backup pertama di luar repo cocok dengan empat tabel sumber. Restore dengan --verify-only di database Neon terpisah cocok per baris. Uji duplikat gagal sesuai harapan dan rollback terverifikasi. Database uji tetap kosong. Panduan di DATA.md. Aturan pemilihan skill dan sub-agent ada di AGENTS.md.

## Langkah berikutnya

Cek log Vercel dan waktu penarikan Neon untuk jendela otomatis pertama 29 Desember 2026 pukul 08.00–08.59 WIB (01.00–01.59 UTC). Tunjukkan bukti ke pemilik sebelum Tahap 3. Backup masih manual dengan npm run backup. Hanya pemilik yang push ke GitHub. Push ke main memicu deployment production.

Tahap 3 perlu menyambungkan owner-open dan peringatan ke Home setelah login. Gunakan publicRepoIds dari database/public.ts untuk respons pengunjung.

## Perlu ditanyain ke pemilik

- D-022 masih terbuka untuk repo kolaborasi. Belum ikut penarikan 2A.
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Node 22.18+ dengan dukungan TypeScript bawaan, tanpa transpiler tambahan. Skema dibuat saat perintah pertama dijalankan. Setelah daftar public lengkap berhasil diterima, repo public lama yang hilang dari daftar ditandai arsip dan visibilitasnya jadi unknown. Riwayatnya tetap disimpan.

Restore membaca RESTORE_DATABASE_URL terpisah dan hanya menerima database kosong. Batas JSON 256 MiB berlaku saat export dan import. Mode --verify-only membatalkan transaksi setelah verifikasi.

Next.js App Router di app/ dari root repo. CRON_SECRET acak tersimpan di .env lokal yang diabaikan Git. Kunci transaksi terpisah dari transaksi per metrik. Belum ada halaman Home.

## Ditemukan, belum dikerjain

Graphify lokal 0.9.133 menolak opsi `--history`. Pembaruan biasa berhasil tanpa menyimpan riwayat. Target graph-sync 0.9.136 sesuai DATA.md. Belum ada perubahan instalasi. Ukur snapshot di Tahap 5 dan bahas posisi node di Tahap 6.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
