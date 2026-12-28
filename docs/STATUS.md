# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-28
**Tahap sekarang:** Backup dan uji restore 2C selesai. Menunggu OK untuk 2D.

## Udah jadi

Collector laptop ke Neon berjalan untuk repo public milik sendiri tanpa fork (D-042). Baris nol keliru sudah dibersihkan sesuai D-043. Dua penarikan ulang berhasil tanpa perubahan jumlah baris atau total. Semua 28 angka harian satu repo cocok dengan halaman Traffic GitHub untuk 14–27 Desember 2026.

TypeScript dan 11 tes lulus, termasuk tes PostgreSQL dengan RAKITIN_TEST_URL dan tabel sementara yang di-rollback. Pakai publicRepoIds dari database/public.ts saat menyiapkan respons pengunjung di Tahap 3.

Backup pertama di luar repo cocok dengan empat tabel sumber. Restore dengan --verify-only di database Neon terpisah cocok per baris. Uji duplikat gagal sesuai harapan dan rollback terverifikasi. Database uji tetap kosong. Panduan di DATA.md. Aturan pemilihan skill dan sub-agent ada di AGENTS.md.

## Langkah berikutnya

Setelah OK 2D, siapkan jadwal harian Vercel dan uji eksekusi otomatis setelah persetujuan deploy terpisah. Penarikan dan backup masih manual dengan npm run collect dan npm run backup. Belum ada izin deploy atau push.

## Perlu ditanyain ke pemilik

- D-022 masih terbuka untuk repo kolaborasi. Belum ikut penarikan 2A.
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Node 22.18+ dengan dukungan TypeScript bawaan, tanpa transpiler tambahan. Skema dibuat saat perintah pertama dijalankan. Setelah daftar public lengkap berhasil diterima, repo public lama yang hilang dari daftar ditandai arsip dan visibilitasnya jadi unknown. Riwayatnya tetap disimpan.

Restore membaca RESTORE_DATABASE_URL terpisah dan hanya menerima database kosong. Batas JSON 256 MiB berlaku saat export dan import. Mode --verify-only membatalkan transaksi setelah verifikasi.

## Ditemukan, belum dikerjain

Graphify lokal 0.9.133 menolak opsi `--history`. Pembaruan biasa berhasil tanpa menyimpan riwayat. Target graph-sync 0.9.136 sesuai DATA.md. Belum ada perubahan instalasi. Ukur snapshot di Tahap 5 dan bahas posisi node di Tahap 6.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
