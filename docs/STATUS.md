# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-28
**Tahap sekarang:** Tahap 1 selesai. Tahap 2 menunggu OK pemilik.

## Udah jadi

Nama Rakitin, satu pemilik per instalasi dan stack A disetujui. Tabel di ARCHITECTURE.md dan keputusan D-021, D-029 sampai D-041 sudah dicatat. Belum ada kode fitur atau penarikan data.

## Langkah berikutnya

Setelah OK Tahap 2, prioritaskan collector manual dari laptop langsung ke Neon. Jangan tunggu web atau deploy. Lanjutkan backup manual di luar repo, uji pemulihan terpisah, lalu minta OK deploy untuk cron dengan database yang sama.

## Perlu ditanyain ke pemilik

- Ada repo private yang mau dilacak, dan akunnya udah GitHub Pro? (tahap 2)
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Kosong.

## Ditemukan, belum dikerjain

Graphify lokal 0.9.133 menolak opsi `--history`. Pembaruan biasa berhasil tanpa menyimpan riwayat. Target graph-sync 0.9.136 sesuai DATA.md. Belum ada perubahan instalasi. Ukur snapshot di Tahap 5 dan bahas posisi node di Tahap 6.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
