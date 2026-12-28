# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-28
**Tahap sekarang:** Tahap 2A disetujui, menunggu kredensial untuk penarikan pertama.

## Udah jadi

Stack A dan satu pemilik per instalasi disetujui. Collector TypeScript, skema empat tabel PostgreSQL dan perintah manual tersedia. GitHub Free, hanya repo public milik sendiri tanpa fork (D-042). `npm run check` dan 5 tes simulasi lulus. Belum ada data asli. Skema belum diuji di PostgreSQL.

## Langkah berikutnya

Setelah pemilik mengisi DATABASE_URL (Neon khusus Rakitin) dan GITHUB_TOKEN di .env lokal, jalankan `npm run collect` dari root. Cek hasil di Neon dan laporkan sebelum lanjut ke 2B. Jangan cetak rahasia. Belum ada izin deploy atau push.

## Perlu ditanyain ke pemilik

- D-022 masih terbuka untuk repo kolaborasi. Belum ikut penarikan 2A.
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Node 22.18+ dengan dukungan TypeScript bawaan, tanpa transpiler tambahan. Skema dibuat saat perintah pertama dijalankan. Setelah daftar public lengkap berhasil diterima, repo public lama yang hilang dari daftar ditandai arsip dan visibilitasnya jadi unknown. Riwayatnya tetap disimpan.

## Ditemukan, belum dikerjain

Graphify lokal 0.9.133 menolak opsi `--history`. Pembaruan biasa berhasil tanpa menyimpan riwayat. Target graph-sync 0.9.136 sesuai DATA.md. Belum ada perubahan instalasi. Ukur snapshot di Tahap 5 dan bahas posisi node di Tahap 6.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
