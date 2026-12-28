# PRD

## Masalah

1. GitHub cuma nampilin view dan clone 14 hari terakhir. Setelah itu datanya hilang.
2. Nggak ada satu tempat buat lihat total semua repo.
3. AI agent sering baca ulang seluruh project cuma buat ngubah satu bagian.
4. Pindah dari satu AI ke AI lain berarti ngejelasin project dari nol.

## Pengguna

- **Pemilik**: satu orang per instalasi, login buat lihat semuanya.
- **Pengunjung**: siapa aja yang buka web-nya, lihat versi public.
- **AI agent**: baca graph dan paket konteks.
- **Orang lain yang mau pakai**: clone repo ini, lalu deploy salinan sendiri dengan token dan database sendiri. Nggak ada fitur daftar akun.

## Siapa bisa lihat apa

| | Pengunjung | Pemilik (login) |
|---|---|---|
| Profil | Ya | Ya |
| Total view dan clone | Cuma dari repo public | Semua repo |
| Detail project public | Ya | Ya |
| Bentuk graph di Home | Cuma repo public, tanpa nama, nggak bisa diklik | Lengkap, bisa diklik |
| Halaman Graph | Nggak | Ya |
| Paket konteks | Nggak | Ya |
| Semua soal repo private, termasuk nama dan jumlahnya | Nggak | Ya |

## Fitur

### Home
- Profil GitHub.
- Total lifetime view dan clone, plus "sejak tanggal berapa".
- Graph gabungan beberapa project.
- Batang view harian per project, dengan pilihan 14 hari, 90 hari, 1 tahun, semua.
- Kompas keramaian dan catatan tempel.
- Lima project teratas, lalu daftar semua project yang bisa dicari dan diurutin.

### Detail project
- Nama, deskripsi, link GitHub, commit terakhir.
- View dan clone lifetime plus grafiknya.
- Stack, dikelompokin: frontend, backend, database, alat.
- Struktur folder.
- README.
- Tombol ke Graph dan Paket konteks, cuma muncul kalau login.

### Graph
- Pas dibuka langsung nampilin semua node, lalu bisa pindah ke tampilan per bagian.
- File config dan library disembunyiin di awal, ada tombol buat munculin.
- Klik node: lokasi file dan link GitHub, dipakai siapa, makai apa.
- Tombol "Kalau ini diubah?" buat nyalain semua bagian yang kena.
- Tombol salin buat dikasih ke agent.
- Riwayat: graph di commit sebelumnya, apa yang nambah dan hilang.

### Paket konteks
Satu file `.md` pendek, urutannya:

1. Project ini apa, 2-3 kalimat
2. Sekarang sampai mana dan langkah berikutnya
3. Keputusan yang udah dikunci beserta alasannya
4. Stack dan cara jalaninnya
5. Peta bagian utama: isinya apa dan nyambung ke mana
6. Cara nyari detail lewat graph, supaya AI baru nggak baca semua file

Nomor 4 dan 5 dibikin otomatis. Nomor 1 sampai 3 diambil dari README, `STATUS.md`, dan `DECISIONS.md` project itu, yang ditulis agent tiap selesai kerja.

### Data
- Tarik view dan clone tiap hari, simpan permanen. Repo baru otomatis ikut.
- Export dan import semua data statistik, karena data ini nggak bisa ditarik ulang.

## User flow

**Pasang pertama kali**
1. Clone repo, isi konfigurasi: token GitHub, password, database.
2. Jalanin. Aplikasi ngecek token dan ngasih tau kalau ada izin yang kurang.
3. Penarikan pertama jalan, 14 hari terakhir langsung muncul.

**Hubungin project ke graph**
1. Di folder project, jalanin satu perintah.
2. Perintah itu bikin graph, ngenalin repo dari alamat git remote, lalu ngirim ke dashboard.
3. Setelah itu graph ke-update tiap pemilik commit atau `git pull` di laptopnya. Commit temen di project kolaborasi masuk pas pemilik pull.

**Mau ngubah sesuatu**
1. Buka Graph, cari bagian yang mau diubah.
2. Tekan "Kalau ini diubah?", lihat yang kena.
3. Salin daftarnya buat agent.

**Pindah AI**
1. Buka project, tekan "Paket konteks".
2. Tempel di AI baru, lanjut kerja.

## Belum dikerjain di versi ini

- Star, fork, issue, dan kotak kontribusi
- Referrer dan halaman populer
- Update graph otomatis lewat GitHub tiap ada push dari siapa pun
- Banyak akun dalam satu instalasi
- Notifikasi
- Ngedit kode atau chat AI di dalam dashboard

## Ukuran berhasil

- 30 hari jalan tanpa ada tanggal yang bolong.
- Orang lain bisa jalanin di lokal cuma dengan ngikutin README.
- AI baru yang cuma dikasih paket konteks bisa jawab: project ini apa, sekarang sampai mana, dan apa yang kena kalau file X diubah.
- Token: hemat berapa pun diterima, tapi diukur.