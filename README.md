# Rakitin

Dashboard GitHub pribadi untuk menyimpan riwayat **view dan clone** serta menjelajahi **peta kode** setiap project. Satu instalasi untuk satu akun. Siapa pun bisa menjalankan salinannya sendiri.

GitHub menyediakan traffic 14 hari terakhir. Rakitin menyimpan angka harian di PostgreSQL dan mempertahankan angka terbesar saat hari yang sama ditarik lagi. Total dihitung sejak data paling awal yang berhasil tersimpan. Hari yang sudah lewat dari jendela GitHub sebelum penarikan pertama tidak bisa dipulihkan. [API traffic GitHub](https://docs.github.com/en/rest/metrics/traffic)

![Home demo dengan grafik traffic mingguan dan peta gabungan lima project](docs/desain/demo-home.png)

## Coba tanpa token

Siapkan Git, Node.js **22.18+** dan npm. Salin URL HTTPS dari tombol **Code** di GitHub, lalu ganti `<URL-REPO>` di bawah. Untuk deploy sendiri, gunakan URL fork milikmu.

```sh
git clone <URL-REPO> rakitin
cd rakitin
npm ci
npm run dev
```

Buka [localhost:3000/demo](http://localhost:3000/demo). Enam project di sini fiktif. Demo tidak membutuhkan GitHub, database, atau file `.env`. Halaman utama `/` tetap khusus data instalasi sendiri.

1. Pilih **14 hari** untuk melihat traffic harian. Peringkat lima project tetap berdasarkan total sepanjang waktu.
2. Buka **peta-kota** lalu **Buka graph**. Arahkan kursor ke titik atau cari `bukaRute`, tekan Enter dan pilih **Kalau ini diubah?** Geser riwayat untuk membandingkan tiga snapshot.
3. Kembali ke detail project dan pilih **Paket konteks** untuk menyalin atau mengunduh ringkasan Markdown.

![Graph peta-kota dalam demo dengan riwayat tiga snapshot](docs/desain/demo-graph.png)

## Hubungkan akun sendiri

Hentikan server dengan Ctrl+C. Salin [`.env.example`](.env.example) ke `.env` di akar project jika belum ada. Simpan rahasia hanya di laptop dan pengaturan server. Jangan gunakan awalan `NEXT_PUBLIC_` atau masukkan `.env` ke Git.

### Database dan token

1. Buat database PostgreSQL kosong khusus Rakitin di Neon. Pilih **Connect** dan salin connection string ke `DATABASE_URL`. Gunakan database yang sama untuk laptop dan deployment. [Panduan Neon](https://neon.com/docs/connect/connect-from-any-app)
2. Di GitHub buka [Fine-grained personal access tokens](https://github.com/settings/personal-access-tokens). Buat token dengan akun sendiri sebagai **Resource owner** dan **All repositories** supaya repo baru ikut terpantau. Salin nilainya ke `GITHUB_TOKEN`. Beri izin repository berikut, semuanya **Read-only**.

| Izin | Dipakai untuk |
| --- | --- |
| Administration | [View dan clone](https://docs.github.com/en/rest/metrics/traffic) |
| Metadata | Daftar dan identitas repo |
| Contents | [README](https://docs.github.com/en/rest/repos/contents), commit dan struktur project |

Collector saat ini mengambil repo **publik milik sendiri, tanpa fork**. Repo privat dan repo tempat kamu hanya berkolaborasi belum ikut. Gunakan database terpisah untuk akun lain. Jika verifikasi publik terakhir lewat 48 jam, repo disembunyikan dari pengunjung sampai terverifikasi lagi.

### Tarik data pertama

```sh
npm run collect
```

Perintah ini memasang [skema statistik](database/001-traffic.sql) dan langsung menyimpan data di Neon. Periksa jumlah repo dan pastikan **Gagal** bernilai 0. Untuk kegagalan 403, cek cakupan repo dan izin Administration. Jika token diganti, perbarui juga di server.

Di **SQL Editor** Neon, pilih database dan branch yang sama. Jalankan isi masing-masing file berikut secara berurutan, satu per satu.

1. [002-owner.sql](database/002-owner.sql) untuk sesi dan batas percobaan login.
2. [003-colors.sql](database/003-colors.sql) untuk warna project.
3. [004-graphs.sql](database/004-graphs.sql) untuk snapshot graph.
4. [005-positions.sql](database/005-positions.sql) untuk menjaga posisi node lama.

```sh
npm run password
npm run dev
```

Masukkan sandi 12–256 karakter dua kali saat diminta. Perintah pertama menyimpan `OWNER_PASSWORD_HASH` di `.env`. Buka [Home](http://localhost:3000), cek angka dan klik avatar untuk login atau menarik ulang data. Tanpa hash, login ditutup. Profil diambil dari pemilik repo yang terlihat. Isi `GITHUB_USERNAME` bila perlu menentukan profil publik secara eksplisit.

## Deploy ke Vercel

1. Impor fork GitHub lewat **New Project** di Vercel. Pilih Next.js, direktori akar repo dan branch produksi `main`.
2. Di environment **Production**, isi `DATABASE_URL`, `GITHUB_TOKEN`, `OWNER_PASSWORD_HASH` dan `CRON_SECRET`. Gunakan hash dari laptop. Buat secret cron acak minimal 16 karakter, terpisah dari token GitHub. Jika memakai graph-sync, tambahkan juga kedua kunci di bagian berikut.
3. Deploy dan cek Home serta login di domain HTTPS. Push ke `main` akan memicu deployment berikutnya. Setelah mengubah environment, deploy ulang. [Integrasi GitHub Vercel](https://vercel.com/docs/git/vercel-for-github)
4. Cek **Cron Jobs** dan log fungsi `/api/cron/collect`. [Jadwal repo](vercel.json) adalah 01.00 UTC atau 08.00 WIB setiap hari. Pada Hobby waktu eksekusi bisa bergeser dalam jam itu. Vercel mengirim `CRON_SECRET` secara otomatis. [Pengaturan cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs)

Untuk menghasilkan satu secret, jalankan perintah ini. Ulangi untuk setiap kunci yang berbeda.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## Peta kode dan backup

Di Detail Project, pilih **Masuk untuk buka graph** dengan sandi pemilik. Setelah login, pilih **Buka graph** atau **Paket konteks**. Pengunjung hanya melihat bentuk graph di Home. Gabungan memakai lima project dengan view terbanyak sepanjang waktu. Project tanpa snapshot dilewati. Peringkat berubah otomatis saat data diperbarui.

Laptop memerlukan Python 3.11+ untuk [memasang graph-sync dan mendaftarkan folder lokal](graph-sync/README.md#tombol-di-detail-project). Di server pengembangan lokal, pemilik bisa memilih **Hubungkan Graphify** sekali lalu **Perbarui graph** jika perlu. Hook Git mengantrekan commit baru. Untuk push dari perangkat lain, siapkan [GitHub Actions per repo](graph-sync/README.md#push-dari-perangkat-lain). Tinjau isi dokumen project sebelum dikirim sebagai bagian snapshot.

- Isi `GRAPH_SYNC_KEY` dan `BACKUP_SYNC_KEY` dengan dua kunci berbeda, masing-masing minimal 32 karakter, di laptop dan server.
- Di laptop, arahkan `RAKITIN_URL` ke domain HTTPS instalasi sendiri. Untuk server lokal, contoh memakai `http://127.0.0.1:3105` setelah `npm run build` lalu `npm run start -- -H 127.0.0.1 -p 3105`.
- Gunakan jadwal mingguan di panduan graph-sync atau jalankan `npm run backup` secara manual. Arsip statistik di `Documents/Rakitin/backups` dalam direktori pengguna tidak terenkripsi. Simpan di luar repo Git. Graph dan sesi login tidak ikut.

Untuk pemulihan, isi `RESTORE_DATABASE_URL` di laptop dengan database **kosong dan terpisah**. Ganti `<arsip>` dengan lokasi file gzip. Baris pertama menguji lalu membatalkan transaksi. Jalankan baris kedua hanya jika siap memulihkan.

```sh
npm run restore -- "<arsip>" --verify-only
npm run restore -- "<arsip>"
```

Sesudah restore, jalankan kembali SQL 002–005 di tujuan dan cek hasil sebelum mengalihkan `DATABASE_URL`.

## Pengembangan

Jalankan `npm run check`, `npm test` dan `npm run build`. Tes integrasi PostgreSQL memakai `RAKITIN_TEST_URL` khusus pengujian. Setelah memasang graph-sync, jalankan `python -m unittest discover -s graph-sync` dari virtual environment. Untuk membandingkan dampak dengan CLI, siapkan graph lokal dan set `RAKITIN_PARITY=1` saat menjalankan tes.

[Arsitektur](docs/ARCHITECTURE.md) · [Aturan data](docs/DATA.md) · [Audit rilis](docs/AUDIT.md) · [Status](docs/STATUS.md)

Rakitin memakai [lisensi MIT](LICENSE). Lihat juga [lisensi font](public/font-licenses.txt) dan [lisensi komponen graph](public/graph-licenses.txt).
