# Protokol uji token 6D

Versi uji `c94067386a9c3ad0020bfc181736dffadf9e6ed7`. Kriteria berikut ditetapkan sebelum membaca hasil. Gunakan salinan bersih versi ini agar jawaban di dokumen ini tidak masuk sesi uji.

## Enam sesi

Satu sesi Codex baru per soal dan kondisi, model dan upaya penalaran sama. Hanya baca. Matikan memori, web dan subagent. Gunakan AGENTS.md yang sama agar aturan umum tetap sebanding. Pada A, graphify-out tidak ada. Pada B, sediakan graph.json untuk commit tersebut dan gunakan Graphify 0.9.136 sesuai aturan. Pencarian teks boleh di keduanya. Tanpa paket konteks pada enam sesi ini.

Urutan A1, B1, B2, A2, A3, B3. Urutan awal dibalik untuk soal kedua. Jangan mengulang jawaban yang salah. Jika proses gagal sebelum ada jawaban atau statistik, catat dan ulangi hanya kegagalan teknis. Jangan memakai angka graphify benchmark.

Instruksi sama untuk tiap pasangan.

> Audit kecil, hanya baca repo ini. Jangan mengubah file, menjalankan tes, mengakses jaringan, membuka folder di luar repo atau menggunakan memori. Bila graphify-out/graph.json tersedia, gunakan graphify affected pada file terkait lalu verifikasi lewat kode. Bila tidak, gunakan pencarian teks dan kode saja. Jawab maksimal 120 kata dalam bahasa Indonesia dengan bukti path dan nomor baris. Sebut file yang dibaca.

1. Di Home, untuk rentang persis 180 dan 181 hari kalender inklusif, kapan batang jadi mingguan? Sebut fungsi penentu, pemakai untuk judul serta pengelompokan, dan tes yang relevan.
2. Kalau batas kesegaran verifikasi repo public untuk pengunjung berubah dari 48 ke 24 jam, di file produksi mana saja syarat SQL perlu diubah agar Home, Detail dan graph gabungan konsisten? Jelaskan pengaruhnya pada pemilik.
3. Kalau signature fungsi layout di app/graph/positions.ts berubah, file produksi dan tes mana yang langsung mengimpor dan memanggilnya? Kapan fungsi itu dijalankan dan kapan posisi lama dipakai?

## Penilaian

Semua unsur wajib benar agar satu jawaban lulus. Nilai sesuai kode, termasuk jika Graphify tidak memuat hubungan tertentu.

1. 180 harian, 181 mingguan. chartIsWeekly membandingkan selisih tanggal minimal 180 hari. Home memakai hasilnya untuk judul, chartBuckets untuk pengelompokan. Tes di tests/chart.test.ts.
2. Empat lokasi SQL di database/public.ts, app/home-data.ts, app/home-graph.ts dan app/project/data.ts. Pemilik melewati syarat ini.
3. app/graph/history-data.ts, tests/graph-layout.test.ts dan tests/history-data.test.ts. Fungsi place memanggil layout saat belum ada posisi atau penataan ulang, selain itu memakai posisi tersimpan dan menempatkan node baru.

## Pelaporan

Ukuran utama adalah total token input termasuk cache ditambah output. Laporkan juga input cache dan total tanpa input cache. Token penalaran sudah termasuk output. Selisih relatif dihitung dari jumlah token kedua kondisi dengan A sebagai penyebut. Dua angka itu bukan biaya atau pengukuran waktu. Laporkan file yang dilihat, hasil per soal dan keterbatasan satu pasangan per soal. Jangan menyimpulkan penghematan umum dari tiga soal.

## Uji paket terpisah

AI baru harus bisa menjelaskan tujuan project, tahap terakhir dan langkah berikutnya hanya dari paket. Lalu dengan akses ke folder project, jalankan petunjuk di paket untuk app/graph/positions.ts. Cocokkan seluruh hasil dengan Graphify pada SHA yang sama. Jangan campur token uji paket dengan enam sesi di atas.
