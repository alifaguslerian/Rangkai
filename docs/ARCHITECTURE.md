# Arsitektur

Dokumen ini ngunci bagian, batas, dan stack Rakitin yang disetujui pemilik di Tahap 1. Satu instalasi buat satu pemilik.

## Bagian sistem

```
 GitHub API                         Laptop pemilik
     |                                    |
     | tiap hari                          | tiap commit atau pull
     v                                    v
[1. collector]                    [2. graph-sync]
 penarik statistik                 jalanin Graphify
     |                                    |
     +----------> [3. Database] <---------+  lewat endpoint ber-key
                        |
                        v
                  [4. web dan API]
                   |          |
              pengunjung    pemilik
```

| Bagian | Tugas | Jalan di |
|---|---|---|
| collector | Ambil traffic dan info repo, simpan | Hosting (terjadwal) atau lokal |
| graph-sync | Jalanin Graphify, rapihin hasil, kirim | Laptop tempat project berada |
| Database | Satu-satunya tempat data permanen | Layanan database, atau lokal |
| web dan API | Tampilan, login, export | Hosting atau lokal |

## Struktur folder

```
Rakitin/
├─ src/
│  ├─ app/              # rute halaman, layout, CSS global dan API Next.js
│  ├─ components/       # komponen yang dipakai lintas fitur
│  ├─ features/         # tampilan, gaya dan logika masing-masing fitur
│  │  ├─ context/
│  │  ├─ demo/
│  │  ├─ graph/
│  │  ├─ home/
│  │  └─ project/
│  └─ server/           # sesi pemilik, autentikasi sync dan tautan repo
│     ├─ collector/     # penarikan traffic dan penjadwalan
│     └─ database/      # akses publik, penerimaan graph dan backup
├─ database/            # migrasi SQL menurut nomor urut
├─ scripts/             # perintah terminal untuk collect, backup, restore dan sandi
├─ graph-sync/          # CLI dan hook Python di laptop
│  └─ tests/            # tes Python
├─ tests/               # tes web dan server, dikelompokkan per fitur
├─ public/              # aset statis dan lisensi pihak ketiga
└─ docs/                # spesifikasi, keputusan, status dan referensi desain
```

Untuk menambah halaman, daftarkan rutenya di `src/app` dan simpan komponen khusus halaman itu di `src/features`. Pindahkan komponen ke `src/components` setelah lebih dari satu fitur memakainya. Kode yang membaca rahasia atau membuka koneksi database hanya boleh berjalan di server atau CLI. Konfigurasi Next.js, npm, TypeScript, Vercel dan `.env` tetap di akar repo.

## Kenapa graph dibikin di laptop

- Graphify program Python yang butuh folder kode, sedangkan hosting serverless kayak Vercel nggak punya folder permanen.
- AI agent di laptop pakai graph yang sama.
- Kalau server nge-clone repo sendiri, angka clone di statistik bisa ikut naik.

## Syarat buat milih stack

Agent bebas ngusulin bahasa, framework, database, dan library graph asal semua ini kepenuhi:

1. Jalan di lokal **dan** di hosting tanpa ngubah kode, cukup beda konfigurasi.
2. Bisa hidup di paket gratis. Target utama Vercel, alternatif lain boleh diusulin beserta alasannya.
3. Data permanen nggak bergantung ke file di server hosting.
4. Jadwal harian cukup sekali sehari. Paket Hobby Vercel nggak bisa lebih sering dari itu, dan waktunya bisa meleset dalam jam yang sama.
5. Ukuran kiriman graph dibatasi. Batas bawaan body request di Vercel 4,5 MB, jadi kiriman perlu dikompres, dipecah, atau diunggah langsung ke penyimpanan.
6. Halaman Graph lancar di 5.000 node dan 15.000 garis di laptop biasa.
7. graph-sync jalan di Windows, macOS, dan Linux. Laptop pemilik Windows.
8. Tampilan bisa dibikin persis kayak `docs/desain/home.jpg`, termasuk garis graph melengkung.
9. Dependensi sesedikit mungkin, dan lisensinya cocok buat repo public.

Batas layanan di atas dicek Desember 2026. Cek ulang sebelum ngusulin.

### Hasil Tahap 1, disetujui 28 Desember 2026

| Bagian | Pilihan | Alasan singkat | Alternatif yang ditolak |
|---|---|---|---|
| Bahasa dan framework | TypeScript, Next.js (React), Route Handlers, Node.js untuk collector, CSS Modules | Web dan perintah lokal pakai logika collector yang sama | SvelteKit dan scoped CSS |
| Database | PostgreSQL di Neon Free, `pg` dan SQL langsung | Penarikan pertama dari laptop langsung masuk Neon. Bisa pakai PostgreSQL lokal lewat konfigurasi | Supabase Free |
| Library graph | Sigma.js (WebGL) dan Graphology di halaman Graph, SVG di Home dan grafik statistik | Zoom dan geser graph besar, kontrol garis lengkung dan bentuk batang di Home | D3.js, Cytoscape.js, React Flow |
| Hosting dan jadwal | Vercel Hobby dan Vercel Cron sekali sehari | Jadwal cukup dalam jam UTC yang dipilih. Collector juga bisa dipanggil manual | Sama di kedua opsi |
| Login | Password dengan hash scrypt, sesi acak di database, cookie HttpOnly dan SameSite, Secure di produksi, pembatasan percobaan login | Satu pemilik, tanpa pendaftaran | Sama di kedua opsi |
| graph-sync | Python lintas OS, utamakan pustaka bawaan, Graphify (`graphifyy` 0.9.136) | Jalan di laptop bersama Git hooks | Sama di kedua opsi |
| Pengujian | Vitest dan Playwright | Uji aturan data dan alur di browser | Sama di kedua opsi |

Konfigurasi koneksi dan rahasia dibaca di sisi server atau proses lokal. Laptop dan hosting Rakitin pakai database Neon yang sama. Uji import pakai database kosong terpisah. Nggak perlu migrasi saat deploy.

Snapshot dikompres gzip per commit. Pecah kiriman besar jadi bagian maksimal sekitar 3 MB per request, gabungkan dan validasi sebelum snapshot tersedia. Baca graph besar bertahap atau lewat streaming. Ukur ukuran snapshot dan kelancaran zoom serta geser di 5.000 node dan 15.000 garis pada Tahap 5.

Pakai font lokal sesuai UI.md. Hindari ORM dan UI kit tambahan. Next.js, Sigma.js, dan Graphology berlisensi MIT, Graphify Apache-2.0. Periksa lisensi dan sertakan pemberitahuan yang diwajibkan saat menambah dependensi atau font.

Acuan paket gratis saat pemilihan stack, cek lagi sebelum deploy. [Neon Free](https://neon.com/pricing) menyediakan 1 GB per project dan 100 CU-hours per bulan per project. [Vercel Cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) mengizinkan sekali sehari di Hobby. [Batas bawaan request](https://vercel.com/docs/functions/limitations) 4,5 MB. Kapasitas gratis terbatas.

## Menjalankan Home

Setelah penarikan pertama, jalankan SQL di database/002-owner.sql dan database/003-colors.sql pada database aplikasi. Jalankan `npm run password` di terminal interaktif untuk membuat hash scrypt lokal di .env. Input disembunyikan. Mulai ulang server setelah mengganti sandi. Gunakan `npm run dev` untuk pengembangan atau `npm run build` dan `npm run start` untuk melihat hasil build.

Di Vercel, simpan OWNER_PASSWORD_HASH sebagai secret production. Jangan kirim sandi atau hash ke browser. Tanpa hash, Home publik tetap tersedia dan login ditolak. Sesi berlaku tujuh hari. Batas login bersama sepuluh percobaan per lima menit. Backup statistik tidak menyertakan sesi, batas login, atau warna.

## Jadwal penarikan

- Vercel pakai root repo. `vercel.json` menjadwalkan GET `/api/cron/collect` setiap hari pada `0 1 * * *` UTC. Target 08.00 WIB, jendela Hobby 08.00–08.59 WIB. Durasi maksimal fungsi 300 detik.
- Untuk production, isi DATABASE_URL, GITHUB_TOKEN dan CRON_SECRET di konfigurasi server. Gunakan secret acak tersendiri minimal 16 karakter. Jangan pakai awalan NEXT_PUBLIC_. Jalankan collector manual sekali untuk menyiapkan tabel sebelum mengaktifkan jadwal.
- Endpoint memeriksa Authorization Bearer sesuai [panduan Vercel](https://vercel.com/docs/cron-jobs/manage-cron-jobs). Respons kosong tanpa cache. Sukses 204, akses ditolak 401, penarikan lain berjalan 409, gagal sebagian 502, konfigurasi atau layanan gagal 503.
- Penarikan memakai dua koneksi. Satu memegang kunci transaksi PostgreSQL selama proses, satu lagi menyimpan hasil per metrik. Kunci yang putus menghentikan penulis.
- Di Tahap 3, hanya setelah sesi pemilik terverifikasi, panggil `runCollection('owner-open')` dari server. `readCollectionState` memakai waktu sukses terakhir paling lama di antara semua pasangan repo public dan jenis traffic. Pasangan tanpa sukses dianggap perlu ditarik. Jangan berikan secret cron ke browser.

## Keandalan

- Kalau jadwal harian gagal, penarikan dicoba lagi waktu pemilik buka dashboard dan data terakhir udah lebih dari 24 jam.
- Pemilik dapet peringatan kalau penarikan terakhir yang berhasil lebih dari 3 hari lalu. Lewat 14 hari, datanya hilang permanen.
- Satu repo gagal nggak boleh ngehentiin repo lain.
- Kalau dashboard mati, `git commit` dan `git pull` pemilik tetap normal.
- Pemilik bisa menekan "Tarik sekarang". Sebelum web tersedia, pakai perintah manual dari laptop.
- Tahap 2 menyediakan perintah backup statistik ke luar repo. Mulai Tahap 5, graph-sync mengunduh export statistik seminggu sekali ke folder di laptop di luar repo, termasuk saat nggak ada commit atau pull.

## Keamanan

- Ada dua tingkat akses: pengunjung dan pemilik. Aturannya di tabel `PRD.md`.
- Penyaringan data private dilakuin **di server**. Jangan ngirim semua data lalu disembunyiin di tampilan.
- Yang private termasuk total gabungan, jumlah project, daftar bahasa, dan node graph.
- Kalau status public atau private sebuah repo belum jelas, anggap private.
- Cek visibilitas tiap penarikan. Kalau verifikasi terakhir lebih dari 48 jam lalu, sembunyikan repo dari seluruh respons pengunjung meski collector berhenti. Lihat DATA.md.
- Token GitHub cuma dibaca di server. Pakai fine-grained token, akses baca aja.
- Endpoint kirim graph dan endpoint jadwal masing-masing pakai key sendiri, terpisah dari password login.
- graph-sync cuma ngirim data graph, README, `DECISIONS.md`, `STATUS.md`, dan daftar dependensi. Isi kode dan `.env` nggak pernah dikirim.
- README dibersihin dari script sebelum ditampilin.
- `.gitignore` udah nyakup `.env`, database lokal, dan `graphify-out/` sebelum commit pertama.
