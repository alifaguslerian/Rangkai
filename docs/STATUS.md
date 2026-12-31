# Status

Di-update tiap selesai kerja. Tulis singkat, cukup buat AI atau orang baru langsung lanjut.

**Terakhir diubah:** 2026-12-31
**Tahap sekarang:** Tahap 6C selesai lokal, tunggu tinjauan pemilik.

## Tentang project

Rakitin adalah dashboard GitHub pribadi yang menyimpan statistik view dan clone sepanjang waktu. Pemilik juga bisa menjelajahi peta kode, memeriksa dampak perubahan dan membawa konteks project ke sesi AI lain.

## Cara menjalankan

Di folder project dengan Node.js 22.18+ dan konfigurasi lokal yang sudah siap, jalankan npm ci lalu npm run dev. Untuk server penerima graph lokal di port 3105, ikuti graph-sync/README.md.

## Udah jadi

Tahap 6C memasang database/005-positions.sql di Neon. Halaman Graph khusus pemilik membaca satu snapshot dan pendahulunya, menyimpan koordinat saat diperlukan dan membandingkan node serta garis sesuai filter. Posisi awal dihitung di server menggantikan Web Worker 5B. Slider mempertahankan kamera. Rapikan posisi meminta konfirmasi dan hanya bisa dijalankan dari commit terbaru. ID yang berubah bisa terbaca sebagai node hilang dan baru.

Perintah history di graph-sync/README.md memproses hingga 50 commit secara merata di jalur first-parent secara default. Rekonstruksi Rakitin sebelum commit 6C mencakup 19 dari 19 commit. Dari 6.778 kemunculan, 705 ID unik dan 6.073 kemunculan ulang memiliki koordinat tetap, termasuk saat muat ulang. Tiga penghapusan terdeteksi. Riwayat dashboard diurutkan menurut waktu commit, lalu waktu penerimaan dan SHA. Perubahan di antara snapshot yang tidak tersimpan tidak ditampilkan satu per satu.

Build, TypeScript, 82 tes Vitest dan 21 tes Python lulus. Chrome lokal dengan sesi sementara diuji pada 320, 390, 820 dan 1440 px. Pengunjung mendapat 404. Zoom 125% dan kanvas tetap saat berpindah. Rincian perubahan, kembali ke terbaru, pembatalan penataan dan panel dampak diuji. Penataan ulang diuji di tabel sementara dengan rollback. Screenshot di tmp/history-*.png.

Tahap 6B menambahkan `& $python $sync init` untuk menyiapkan AGENTS.md, docs/STATUS.md dan docs/DECISIONS.md di repo Git tujuan. Perintah ini hanya membuat file baru dengan mode eksklusif. Dokumen di root mendapat prioritas. File yang dihapus tetapi masih tercatat di index atau HEAD dilewati. Usulan aturan Graphify untuk AGENTS.md lama hanya muncul di terminal. Panduan di graph-sync/README.md.

Build, TypeScript, 75 tes Vitest dan 17 tes Python lulus. Tujuh tes init mencakup repo sementara Windows, pemanggilan ulang dari subfolder, file lama dan kosong, penghapusan sebelum dan sesudah staging, penulisan bersamaan, konflik file docs serta junction ke luar repo.

Tahap 6A mengaktifkan Paket konteks dari Detail khusus pemilik. Pratinjau, salinan dan unduhan Markdown memakai satu snapshot terbaru. Enam bagian berbagi target 4.000 token. Perkiraan lokal menghitung potongan kata, angka dan tanda baca, sehingga hasil tokenizer model bisa berbeda. Jika README kosong, bagian Tentang project dan Cara menjalankan di STATUS.md bisa jadi sumber dengan atribusi. Snapshot lama tetap seperti saat direkam.

Build, TypeScript, 75 tes Vitest dan 10 tes Python lulus. Di Chrome dengan sesi sementara, pengunjung mendapat 404, pemilik membuka paket dari Detail, dan salinan sama dengan unduhan. Snapshot d5f485b menghasilkan perkiraan 3.971 token. Diuji pada 320, 390 dan 1440 px. Screenshot lokal di tmp/context-*.png.

Tahap 5D memasang graph gabungan di Home. Maksimal 600 titik termasuk teknologi bersama. Graph memakai file app dari lima besar lifetime tanpa pengganti. Teknologi coklat perlu bukti impor di dua project dan mengarah ke project terkait dengan peringkat tertinggi. Posisi deterministik disimpan di memori server per kelompok akses sampai urutan, nama, warna atau snapshot berubah. Akses dicek lagi sebelum memakai cache. Pengunjung hanya menerima geometri dan warna. Pemilik bisa melihat project yang belum terhubung, sorot file, pakai tombol panah dan buka halaman Graph.

Build, TypeScript, 67 tes Vitest termasuk PostgreSQL dan perbandingan Graphify, serta 10 tes Python lulus. Dua tes hook yang gagal di sandbox lulus saat diulang di luar sandbox Windows. Saat uji Chrome dengan sesi sementara, satu dari lima project punya graph, 50 titik dan 65 garis. Semua titik bisa dijangkau di delapan lebar layar dari 320 sampai 1920 px. Screenshot di tmp/home5d-*.png. Gabungan lintas project, batas titik, peringkat keenam, kondisi kosong dan privasi diuji dengan data tes.

Tahap 5C menampilkan dampak dua langkah di panel pemilik. Hitung dari seluruh snapshot walau filter aktif. Biru untuk langkah satu, oranye untuk langkah dua, garis putus-putus untuk jalur perkiraan. Salinan memuat file, baris dan relasi. Hasil dikelompokkan per file dan test dipisah.

Build dan TypeScript lulus. Sebelum commit, 60 tes Vitest dan 10 tes Python lulus. Enam pembandingan CLI Graphify 0.9.136 (snapshot.py, readHome, readGraph, isOwner, mount, receive) cocok termasuk urutan. Uji library pada 612 node menghasilkan 1.484 hasil tanpa selisih ID, langkah, relasi, file dan baris. Ulangi setelah memperbarui graph lokal dengan $env:RAKITIN_PARITY='1' lalu npm.cmd test -- tests/impact-parity.test.ts --reporter=verbose. Di Chrome lokal salinan untuk readHome, isOwner dan readGraph cocok dengan CLI pada snapshot uji. Screenshot di tmp/impact-*.png.

Tahap 5B mengaktifkan Buka graph di Detail Project khusus pemilik. Halaman /graph/[name] dan GET /api/graph/[name] memeriksa sesi secara terpisah dan memberi 404 ke pengunjung. Snapshot terbaru dibaca dari Neon tanpa dokumen dan dependensi. Sigma.js dan Graphology memakai posisi yang dihitung di Web Worker. Lisensi di public/graph-licenses.txt.

Build, TypeScript, 55 tes Vitest dan 8 tes Python lulus. Chrome lokal 1440 dan 390 px memakai sesi sementara dengan snapshot 006af32. Awalnya 388 node dan 693 garis, setelah konfigurasi dan library diaktifkan 498 node dan 939 garis. Hover, klik, panel, pencarian, per bagian, ganti nama lalu muat ulang, filter dan zoom diuji. Geser dan zoom diuji pula dengan data sintetis 5.000 node dan 15.000 garis. Uji project terbesar milik pemilik masih menunggu project itu terhubung. Screenshot di tmp/live5-{all,hover,node,groups,mobile,mobile-panel}.png.

Tahap 5A memakai Graphify 0.9.136 dan parser SQL di .venv. Dua tabel graph_snapshots dan graph_parts terpasang di Neon. Rakitin terhubung lewat hook lokal. Commit 1c0b2d2 memuat 390 node dan 659 garis, snapshot gzip 21.704 byte termasuk dokumen serta dependensi, setara sekitar 21,7 MB per 1.000 snapshot seukuran ini sebelum overhead database. Panduan di graph-sync/README.md.

Build dan TypeScript lulus, 46 tes Vitest dan 8 tes Python lulus. Uji Windows di repo sementara menjalankan commit, pull, post-rewrite, hook lama, antrean offline, retry HTTP 503 serta pemeriksaan field dan penanda kode, skrip paket dan .env. Uji PostgreSQL sementara mencakup kiriman terpotong, duplikat dan skema asing. Snapshot pertama dikirim ulang ke Neon lewat server lokal.

Task Windows Rakitin-WeeklyBackup aktif. Cek setiap hari pukul 09.00 lokal, simpan tiap tujuh hari ke Documents/Rakitin/backups. Uji jalan langsung menghasilkan kode 0. Download lokal, pencegahan backup ganda dan exporter cadangan saat localhost menolak koneksi sudah diuji. Belum melewati tujuh hari kalender.

Detail Project tersedia lewat kedua daftar di Home. Statistik dari Neon, commit, struktur folder, dependensi dan README dari GitHub. Uji Chrome pada tiga repo publik menghasilkan kombinasi Next.js dengan Socket.IO, Next.js dengan PostgreSQL, serta Astro dengan Tailwind CSS. File asal ditautkan ke commit yang diperiksa. Lebar 320, 390, 820 dan 1440 px tidak meluber. Screenshot di tmp/detail-1440.png dan tmp/detail-390.png.

Build dan 44 tes lulus. Pada build lokal, data uji di tabel sementara Neon menghasilkan HTTP 404 yang sama untuk repo privat, verifikasi berumur 49 jam dan nama yang tidak terdaftar. Penarikan privat tetap ditunda sesuai D-042.

Cron /api/cron/collect aktif dengan jadwal 0 1 * * * UTC. Pada 29 Desember 2026, log request Vercel mencatat HTTP 204 pukul 08.21.55 WIB dan Neon mencatat kedua metrik berhasil pukul 08.22.06–08.22.54 WIB. Pemilik menyetujui Home adaptif.

Home memakai data asli Neon dan profil publik GitHub. Migrasi 002-owner.sql dan 003-colors.sql sudah diterapkan di Neon dengan izin pemilik. Build, TypeScript dan 28 tes lulus termasuk isolasi data private dan batas 48 jam. Chrome lokal diuji pada 320, 390, 820, 1280 dan 1440 px. Filter, pencarian, urutan, login sementara, download backup dan logout berhasil. Angka Home cocok dengan Neon. Tangkapan layar lokal ada di tmp/ dan diabaikan Git.

Collector laptop ke Neon berjalan untuk repo public milik sendiri tanpa fork (D-042). Baris nol keliru sudah dibersihkan sesuai D-043. Dua penarikan ulang berhasil tanpa perubahan jumlah baris atau total. Semua 28 angka harian satu repo cocok dengan halaman Traffic GitHub untuk 14–27 Desember 2026.

Build Next.js, TypeScript dan 16 tes lulus termasuk tes PostgreSQL dengan RAKITIN_TEST_URL dan tabel sementara yang di-rollback. Uji HTTP build production lokal menghasilkan 401 untuk secret salah atau kosong, 405 untuk HEAD/POST, 409 saat terkunci, dan 204 untuk penarikan asli ke Neon. Jalur owner-open melewati data yang masih segar.

Backup pertama di luar repo cocok dengan empat tabel sumber. Restore dengan --verify-only di database Neon terpisah cocok per baris. Uji duplikat gagal sesuai harapan dan rollback terverifikasi. Database uji tetap kosong. Panduan di DATA.md. Aturan pemilihan skill dan sub-agent ada di AGENTS.md.

## Langkah berikutnya

Bahas tiga tugas untuk pengukuran perbandingan token di 6D. Uji geser dan zoom di project terbesar saat sudah terhubung. Hanya pemilik yang push ke GitHub. Push ke main memicu deployment production.

Pemilik perlu menetapkan sandi lewat npm run password, restart server lokal dan memasang OWNER_PASSWORD_HASH sebagai secret production sebelum rilis. Login ditutup ketika hash belum ada.

## Perlu ditanyain ke pemilik

- D-022 masih terbuka untuk repo kolaborasi. Belum ikut penarikan 2A.
- Lisensi (tahap 7)
- Usulan dan detail di `DECISIONS.md` yang belum dikonfirmasi, sesuai tahapnya

## Keputusan kecil yang diambil agent

Snapshot 5C menandai graph.impact_version=1, menyimpan lokasi pemanggilan gabungan dan ID method yang di-override. Tidak ada perubahan skema SQL. Graph lama tetap bisa dilihat, tapi tombol dampak menunggu snapshot baru karena lokasi tambahan sudah hilang. Gunakan server penerima versi 5C sebelum sync commit baru. Snapshot lama tidak ditimpa.

Nama bagian bawaan dari Graphify. Nama ubahan disimpan di localStorage browser per repo dengan penanda file dominan atau ID node, bukan nomor komunitas. Perubahan file dominan bisa membuat nama kembali ke bawaan. Belum ada sinkronisasi nama antarperangkat atau perubahan skema Neon.

RAKITIN_URL masih mengarah ke server lokal port 3105. Jika mati, antrean menunggu pemicu berikutnya atau sync manual. Saat rilis, set GRAPH_SYNC_KEY dan BACKUP_SYNC_KEY di server sesuai .env lokal, lalu ganti RAKITIN_URL di laptop ke HTTPS production. Belum ada perubahan environment Vercel. Jadwal cek backup pukul 09.00 terpisah dari cron traffic, dengan fallback ke exporter Node hanya jika server lokal menolak koneksi.

Detail memakai marked untuk membaca Markdown, React merender elemen terpilih tanpa HTML mentah dan gambar berupa tautan. Pengunjung memakai API GitHub anonim. Jika kuota habis atau koneksi gagal, statistik tetap tersedia sesuai verifikasi Neon. Batas per halaman 15 detik untuk GitHub, 2.000 folder, 16 manifest masing-masing 128 KiB, README 512 KiB. Deteksi berdasarkan pola dependensi yang dikenal, konfigurasi dinamis bisa terlewat.

Terapkan D-024 dan D-026 sesuai DATA.md dan UI.md atas arahan langsung mengerjakan UI. Warna disimpan per kelompok akses. Pakai SOURCE_REPO_URL untuk footer lokal atau metadata Git Vercel. Font lokal dari Fontsource.

Node 22.18+ dengan dukungan TypeScript bawaan, tanpa transpiler tambahan. Skema dibuat saat perintah pertama dijalankan. Setelah daftar public lengkap berhasil diterima, repo public lama yang hilang dari daftar ditandai arsip dan visibilitasnya jadi unknown. Riwayatnya tetap disimpan.

Restore membaca RESTORE_DATABASE_URL terpisah dan hanya menerima database kosong. Batas JSON 256 MiB berlaku saat export dan import. Mode --verify-only membatalkan transaksi setelah verifikasi.

Next.js App Router di app/ dari root repo. CRON_SECRET acak tersimpan di .env lokal yang diabaikan Git. Kunci transaksi terpisah dari transaksi per metrik.

## Ditemukan, belum dikerjain

Graphify global 0.9.133 tetap terpasang. Gunakan .venv/Scripts/graphify.exe untuk --history. Ikuti D-061 untuk posisi node saat 6C.

## Hasil ukur token

Diisi di tahap 6.

| Tugas | Token tanpa graph | Token dengan graph | Hasil bener? |
|---|---|---|---|
