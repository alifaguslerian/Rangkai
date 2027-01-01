# Keputusan

Tambah di bawah, jangan hapus yang lama. Kalau diganti, tulis "diganti oleh D-xxx".

## Disepakati pemilik, 28 Desember 2026

| No | Keputusan | Alasan |
|---|---|---|
| D-001 | Data dikumpulin mulai penarikan pertama. Data lama yang udah hilang dibiarin | GitHub cuma nyediain 14 hari |
| D-002 | Empat halaman: Home, Detail project, Graph, Paket konteks | Sesuai kebutuhan pemilik |
| D-003 | Tech stack diusulin agent, disetujui pemilik | Permintaan pemilik |
| D-004 | Di-hosting supaya selalu nyala, target utama Vercel | Permintaan pemilik |
| D-005 | Repo public, bisa di-clone dan jalan di lokal | Biar orang lain bisa pakai |
| D-006 | Hemat token itu bonus, bukan syarat | Hasilnya belum pasti, jadi diukur dulu |
| D-007 | Web campuran: profil dan statistik repo public kebuka, graph dan repo private cuma buat pemilik | Bisa jadi portofolio tanpa ngebuka project private |
| D-008 | Graph dibikin di laptop pemilik, ke-update tiap commit dan `git pull` | Agent kerjanya di laptop, dan pemilik cuma ngoding di satu perangkat |
| D-009 | Update graph lewat GitHub nggak dikerjain dulu | Buat project kolaborasi, `git pull` udah cukup |
| D-010 | Halaman Graph buka semua node dulu, lalu bisa pindah ke tampilan per bagian | Pemilik suka tampilan Graphify |
| D-011 | Isi panel node: lokasi, dipakai siapa, makai apa, "Kalau ini diubah?", salin | Udah cukup menurut pemilik |
| D-012 | Isi Home dan Detail project sesuai `PRD.md`. Star, fork, issue, dan kontribusi nggak ikut | Udah ada di GitHub dan nggak hilang |
| D-013 | Gaya UI ngikutin `docs/desain/home.jpg` | Dipilih pemilik |
| D-014 | Home punya graph gabungan. Pengunjung cuma lihat bentuknya dari repo public, tanpa nama dan nggak bisa diklik | Nyatuin D-007 sama D-013 |
| D-015 | Di Home satu warna satu project, coklat buat teknologi yang dipakai bareng | Biar warna ada artinya |
| D-016 | Kompas nunjukin keramaian 7 hari terakhir dibanding biasanya. Catatan tempel nunjukin project yang aktif minggu ini | Disepakati bareng D-013 |
| D-017 | Semua teks di web bahasa Indonesia | Disepakati bareng D-013 |
| D-018 | Isi paket konteks enam bagian sesuai `PRD.md` | Udah cukup menurut pemilik |
| D-019 | Urutan tujuh tahap sesuai `TASKS.md`, penarik data paling awal | Data yang telat ditarik nggak bisa balik |
| D-020 | Agent wajib diskusi sesuai aturan di `AGENTS.md` | Pemilik nggak mau dikerjain sepihak |

## Usulan yang belum dibantah

Diusulin waktu diskusi dan pemilik nggak keberatan, tapi belum dijawab langsung. Konfirmasi waktu masuk tahapnya.

| No | Usulan | Konfirmasi di |
|---|---|---|
| D-021 | Orang lain pakai dengan deploy salinan sendiri, nggak ada fitur daftar akun | Tahap 1 |
| D-022 | Repo di akun orang lain dipisah dari total lifetime | Tahap 2 |

## Detail tambahan, belum dibahas

Diisi supaya dokumen lengkap. Tunjukin ke pemilik waktu masuk tahapnya.

| No | Detail | Bahas di |
|---|---|---|
| D-023 | Rumus kompas: 7 hari terakhir dibanding 28 hari sebelumnya | Tahap 3 |
| D-024 | Lima project teratas dapet warna, sisanya jadi "Lainnya" | Tahap 3 |
| D-025 | Batang jadi per minggu kalau rentangnya lebih dari 180 hari | Tahap 3 |
| D-026 | Cuma ada tema terang | Tahap 3 |
| D-027 | Graph di Home maksimal sekitar 600 node | Tahap 5 |
| D-028 | Di halaman Graph warna artinya bagian, bukan project | Tahap 5 |

## Konfirmasi pemilik, 28 Desember 2026

Catatan di atas tetap sebagai riwayat. D-021 sudah disetujui. D-023 dikonfirmasi untuk rumus pembanding dan dilengkapi D-036. D-022 dan D-024 sampai D-028 tetap dibahas sesuai tahapnya. Peringkat lifetime sudah pasti, aturan pembagian warna D-024 masih terbuka.

| No | Keputusan | Alasan |
|---|---|---|
| D-021 | Satu pemilik per instalasi. Orang lain deploy salinan sendiri, tanpa daftar akun | Token dan database tiap pemilik terpisah |
| D-029 | Nama project Rakitin | Nama pilihan pemilik |
| D-030 | Stack A sesuai tabel ARCHITECTURE.md. Next.js, TypeScript, Neon PostgreSQL, Sigma.js dan Vercel | Collector bisa dipakai bersama web dan CLI, cocok dengan Vercel, ruang database gratis lebih besar dari alternatif SvelteKit dan Supabase |
| D-031 | Tarik pertama dari laptop langsung ke Neon yang juga dipakai hosting | Selamatkan data sebelum lewat 14 hari tanpa migrasi saat deploy |
| D-032 | Snapshot graph terkompresi per commit. Ukur ulang di Tahap 5 | Contoh 1.330 node sekitar 53 KB per snapshot, sekitar 53 MB per 1.000 commit |
| D-033 | Backup export statistik ke laptop di luar repo. Manual sejak Tahap 2, otomatis mingguan lewat graph-sync di Tahap 5 | Riwayat lama nggak bisa ditarik ulang dan backup bisa berisi data private |
| D-034 | Cek visibilitas tiap penarikan. Sembunyikan dari pengunjung jika verifikasi lebih dari 48 jam lalu. Pemilik bisa tarik sekarang | Batasi paparan data usang saat status repo berubah atau cek gagal |
| D-035 | Tetap simpan angka harian terbesar per repo, tanggal UTC, dan jenis | Penarikan berulang nggak menggandakan atau menurunkan angka tersimpan |
| D-036 | Kompas membandingkan 7 hari dengan 28 hari sebelumnya. Untuk 14–27 hari pembanding pakai rata-rata yang tersedia | Hari tanpa data nggak dianggap nol |
| D-037 | Lima besar selalu dari view lifetime. Rentang cuma memengaruhi grafik batang | Peringkat dan total tetap konsisten saat rentang berubah |
| D-038 | Lewati project lima besar yang belum punya graph, tanpa pengganti. Tunjukkan yang belum terhubung ke pemilik | Graph tetap mewakili lima besar dan pemilik tahu apa yang perlu dihubungkan |
| D-039 | Uji kesetaraan hasil dampak dengan `graphify affected` pada graph yang sama | Hasil dashboard harus cocok dengan alat yang dipakai agent |
| D-040 | Paket berisi peta ringkas dan cara menjalankan `graphify affected`. Tes file X memberi AI akses folder project | Dampak spesifik bisa dicek tanpa memuat seluruh graph dalam paket |
| D-041 | Bahas cara menjaga posisi node di Tahap 6 | Tekniknya diputuskan saat mengerjakan riwayat |
| D-042 | 28 Desember 2026, Tahap 2A hanya menarik traffic repo public milik sendiri, tanpa fork. Tunda repo private | Pemilik masih memakai GitHub Free dan ingin menyelamatkan data yang tersedia dulu |
| D-043 | 28 Desember 2026, pemilik menyetujui pembersihan satu kali atas 30 baris nol keliru setelah verifikasi ulang | Tanggal di luar rentang GitHub harus tetap tanpa data. Jangan hapus nol yang sah |
| D-044 | 28 Desember 2026, backup manual JSON gzip bertanggal ke Documents/Rakitin/backups di folder pengguna. Validasi dan uji restore di database kosong terpisah | Salinan di luar repo bisa dipulihkan tanpa menimpa data utama |
| D-045 | 28 Desember 2026, pilih skill dan sub-agent sesuai kebutuhan tiap bagian, secukupnya | Hindari pemanggilan yang nggak relevan dan pekerjaan dobel |
| D-046 | 28 Desember 2026, Vercel Cron harian pukul 08.00 WIB (01.00 UTC), bisa berjalan sampai 08.59 WIB di Hobby | Penarikan setelah pergantian tanggal UTC saat laptop mati. Deploy tetap butuh persetujuan terpisah |
| D-047 | 28 Desember 2026, deploy production lewat integrasi GitHub di Vercel Hobby. Pemilik sendiri yang push, agent hanya commit lokal | Setiap push pemilik ke main memicu deployment otomatis. Pemilik mengendalikan waktu rilis |
| D-048 | 28 Desember 2026, Home adaptif selama graph belum tersedia. Setelah ada graph, ikuti home.jpg | Ruang tetap terisi tanpa graph palsu |
| D-049 | Default Semua, D-025 disetujui. Batang tipis adaptif, mingguan di atas 180 hari | Grafik terbaca untuk riwayat pendek maupun panjang |
| D-050 | Inisial sebagai avatar dan akses dialog login. Menu pemilik berisi tarik sekarang, backup dan keluar | Pertahankan komposisi profil referensi |
| D-051 | Daftar semua project dibuka di halaman yang sama dengan pencarian dan pengurutan. Branding footer kecil dengan tautan GitHub. Logo ditunda | Fokus pada lima besar tanpa menambah navigasi |
| D-052 | Animasi halus saat masuk dan berinteraksi, hormati reduced motion | Jaga karakter tenang referensi |
| D-053 | Pemilik mengizinkan tiga tabel baru di Neon untuk sesi, batas percobaan login dan warna | Login dan warna konsisten lintas proses tanpa mengubah tabel statistik |

### D-054 — Home selama graph belum tersedia

Pemilik menyetujui tampilan adaptif pada 29 Desember 2026 karena ruang tengah bisa dipakai kompas dan catatan untuk sementara. Saat graph tersedia, keduanya kembali ke bawah angka clone sesuai home.jpg.

### D-055 — Detail Project

Pada 29 Desember 2026 pemilik menyetujui mockup Detail Project karena tampilannya sudah cocok. Pakai gaya kertas Home, catatan commit terakhir, grafik view dan clone berdampingan, teknologi beserta file asal dan struktur folder, lalu README. Kolom ditumpuk di layar kecil.

### D-056 — Tahap 5A

Pada 29 Desember 2026 pemilik menyetujui hasil Tahap 4, pemasangan Graphify 0.9.136 di environment khusus Rakitin agar riwayat bisa dipakai tanpa mengganti versi global, serta dua tabel baru di Neon untuk snapshot dan bagian kiriman. Tabel statistik tetap utuh. Hanya commit lokal.

### D-057 — Label di kanvas Graph

Pemilik meminta kanvas hanya memperlihatkan titik dan garis supaya teks tidak memenuhi peta. Nama node dan bagian muncul saat kursor diarahkan ke titik lalu hilang saat kursor pergi. Klik atau ketuk tetap membuka detail.

### D-058 — Persetujuan Graph Tahap 5B

Pada 29 Desember 2026 pemilik menyetujui mockup revisi sesuai D-057. Kanvas tanpa label permanen memberi ruang untuk melihat hubungan antartitik. Implementasi disetujui sampai commit lokal saja.

### D-059 — Persetujuan dampak Tahap 5C

Pada 29 Desember 2026 pemilik menerima Tahap 5B dan menyetujui Tahap 5C dengan syarat hasil dampak sama persis dengan graphify affected. D-039 berlaku pada graph yang sama supaya pemilik dan agent mengambil keputusan dari hasil yang konsisten. Commit lokal saja.

### D-060 — Persetujuan graph gabungan Tahap 5D

Pada 31 Desember 2026 pemilik menerima hasil 5C dan menyetujui 5D. Home mengikuti home.jpg saat ada graph dan tetap memakai layout adaptif saat kosong. Peringkat lifetime tetap sama supaya graph dan daftar project mewakili lima besar yang sama. Commit lokal saja.

### D-061 — Posisi node di riwayat

Pada 31 Desember 2026 pemilik memilih B. Kunci posisi node lama dan tempatkan node baru dekat tetangganya. Pertahankan koordinat node yang hilang supaya perubahan mudah dibandingkan saat slider digeser. Implementasi dan penyimpanan posisi menunggu 6C.

### D-062 — Batas token fleksibel

Pada 31 Desember 2026 pemilik memilih B untuk 6A. Pertahankan enam bagian dan perintah Graphify lengkap. Bagikan ruang yang tersisa sesuai kebutuhan project dengan prioritas progres, keputusan, peta, stack, lalu deskripsi. Target maksimal 4.000 token berdasarkan perkiraan. Tandai bagian yang diringkas agar pemilik tahu apa yang perlu dicek di sumber asli.

### D-063 — Persiapan dokumen tanpa menimpa file

Pada 31 Desember 2026 pemilik menerima 6A dan menyetujui perintah init untuk 6B. Buat hanya dokumen yang belum ada agar catatan dan aturan lama tetap utuh. Kalau AGENTS.md sudah ada, tampilkan usulan aturan Graphify yang belum terdeteksi di terminal untuk ditinjau pemilik.

### D-064 — Posisi graph di Neon

Pada 31 Desember 2026 pemilik memilih B dan mengizinkan tabel graph_positions untuk menyimpan satu pasangan koordinat per ID node per repo. D-061 berlaku lintas perangkat tanpa menyalin koordinat ke tiap snapshot. Rapikan posisi hanya setelah konfirmasi pemilik dan berlaku untuk seluruh riwayat.

### D-065 — Commit lokal per kelompok

Mulai Tahap 6D, pemilik meminta commit lokal dipisah per kelompok perubahan agar tiap tujuan bisa ditinjau sendiri. Berlaku juga untuk pekerjaan berikutnya. Push tetap dilakukan pemilik sesuai D-047.

### D-066 — Lisensi MIT

2027-01-01. Pemilik memilih MIT agar orang lain mudah memakai, memodifikasi dan membagikan salinan Rakitin dengan menyertakan pemberitahuan hak cipta dan lisensi. Komponen pihak ketiga tetap mengikuti lisensinya masing-masing.

### D-067 — Ringkasan Home satu layar di desktop

2027-01-01. Pemilik meminta proporsi Home mengikuti home.jpg agar graph tidak mendorong grafik batang dan lima project keluar dari layar laptop. Sesuaikan dengan tinggi ruang browser. Daftar lengkap, konten panjang dan layar HP tetap boleh digulir. Pemilihan graph tetap mengikuti D-060.

### D-068 — Sinkronisasi saat push untuk lima repo publik

2027-01-01. Pemilik menyetujui GitHub Actions di lima repo yang sekarang terhubung agar graph tetap diperbarui saat laptop mati. Setiap push ke branch utama mengirim snapshot commit terakhir. Tiap repo memakai kunci sendiri, sedangkan kunci induk ada di server dan konfigurasi lokal pemilik. Perubahan peringkat Home tidak memasang atau mencabut workflow. Pemilik tetap mengatur password dan melakukan push sendiri.

## Format keputusan baru

```
### D-0xx: judul
Tanggal:
Keputusan:
Alasan:
Alternatif yang ditolak:
Ditinjau ulang kalau:
```
