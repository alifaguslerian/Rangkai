# Data

## 1. Traffic GitHub

| Data | Endpoint |
|---|---|
| Clone | `GET /repos/{owner}/{repo}/traffic/clones` |
| View | `GET /repos/{owner}/{repo}/traffic/views` |
| Daftar repo | `GET /user/repos?affiliation=owner` |

Token fine-grained dengan izin repository: **Administration (read)** buat traffic, **Contents (read)** buat README dan struktur, **Metadata (read)**. Pilih "All repositories" supaya repo baru otomatis ikut.

Batasan dari GitHub:
- Cuma 14 hari terakhir, per hari, pakai tanggal UTC.
- Traffic repo private butuh GitHub Pro atau paket berbayar lain. Di paket Free cuma repo public.
- Traffic cuma bisa dibaca kalau pemilik token punya akses push ke repo itu.

### Aturan simpan

1. Kunci unik: `github_repo_id` + `tanggal` + `jenis` (view atau clone). Pakai ID, bukan nama, karena repo bisa ganti nama.
2. Tiap penarikan nyimpen semua hari yang dikasih API, bukan cuma hari ini. Jadi hari yang kelewat masih ketutup selama belum lewat 14 hari.
3. Kalau tanggalnya udah ada, simpan angka yang **lebih besar**. Angka hari ini masih jalan, dan total satu hari nggak mungkin turun.
4. Tanggal yang nggak muncul padahal masuk rentang penarikan yang berhasil berarti **0**. Tanggal di luar rentang itu berarti **nggak ada data**. Bedain keduanya di grafik.
5. Repo yang dihapus atau dipindah tetap disimpan dan ditandai arsip.
6. Fork nggak ikut secara default.
7. Simpan juga angka unique 14 hari dari API beserta waktu ambilnya.

### Visibilitas

Cek visibilitas tiap repo setiap penarikan. Catat waktu terakhir **berhasil** memverifikasi status secara terpisah dari keberhasilan menarik traffic. Kegagalan cek nggak memperbarui waktu itu.

Pengunjung cuma boleh menerima data repo yang terakhir terverifikasi public paling lama 48 jam lalu. Status private langsung disembunyikan, begitu juga status yang belum pernah jelas. Terapkan saat melayani permintaan, termasuk pada cache, detail, total, peringkat, bahasa, kompas, catatan, dan graph gabungan. Repo yang disembunyikan tetap tersimpan untuk pemilik.

### Backup statistik

Perintah manual menyimpan export statistik di laptop di luar repo sejak Tahap 2. Di Tahap 5, graph-sync mengunduh export lewat akses khusus yang terautentikasi seminggu sekali. Backup bisa berisi data private. Uji pemulihan ke database kosong terpisah.

Jalankan dari root dengan Node.js 22.18+ dan dependensi terpasang.

1. Isi `DATABASE_URL` di `.env`. Jalankan `npm run backup`. File `rakitin-<waktu UTC>.json.gz` masuk ke `Documents/Rakitin/backups` di folder pengguna. Simpan path yang dicetak. Gzip mengompres data tanpa mengenkripsinya.
2. Untuk pemulihan, isi `RESTORE_DATABASE_URL` dengan koneksi PostgreSQL ke database terpisah yang kosong tanpa tabel. Biarkan `DATABASE_URL` tetap menunjuk sumber.
3. Jalankan `npm run restore -- "<path file.json.gz>" --verify-only` buat uji. Semua baris dibandingkan lalu transaksi dibatalkan.
4. Untuk menyimpan hasil pemulihan, jalankan `npm run restore -- "<path file.json.gz>"`. Kalau validasi gagal, transaksi dibatalkan. Perintah ini nggak mengganti koneksi aplikasi.

Format `rakitin-statistics` versi 1 memuat repositories, traffic_daily, traffic_snapshots dan collection_runs dalam satu transaksi baca. Bigint dan waktu disimpan sebagai teks. Batas JSON sebelum kompresi 256 MiB. Restore memakai skema di `database/001-traffic.sql`, menjaga ID penarikan dan mengatur nomor berikutnya.

### Repo di akun orang lain

Repo kolaborasi di akun temen atau organisasi **nggak masuk total lifetime**. Kalau ditampilin, taruh di kelompok terpisah. Jenis token buat repo kayak gini bisa beda, jadi cek dulu ke dokumentasi GitHub dan tanya pemilik sebelum dikerjain.

### Aturan hitung

| Angka | Cara | Label |
|---|---|---|
| Lifetime view dan clone | Jumlah semua hari | "sejak {tanggal pertama}" |
| Unique 14 hari | Langsung dari API | "Unique 14 hari terakhir" |
| Unique lebih dari 14 hari | Jumlah unique harian | "Jumlah unique harian", bukan "pengunjung unik" |

- Unique nggak bisa dijumlah jadi unique lifetime, karena orang yang sama di dua hari kehitung dua kali.
- Clone bisa juga berasal dari bot atau CI, jadi jangan disebut "jumlah pengguna".
- Semua angka dihitung terpisah buat pengunjung (repo public) dan pemilik (semua repo).

## 2. Angka khusus Home

### Batang harian

- Satu batang satu hari, isinya view, ditumpuk per project.
- Pilihan rentang cuma mengubah grafik batang. Total, lima besar berdasarkan view lifetime, graph gabungan, kompas, dan catatan tetap.
- Rentang lebih dari 180 hari: satu batang satu minggu, dan keterangannya ikut berubah.
- Urutan tumpukan tetap: project dengan total terbesar paling atas.
- Label angka cuma di dua puncak tertinggi, isinya **total view hari itu**, bukan total lifetime. Format angka Indonesia: `2.405`.

### Warna project

- Lima project dengan view lifetime terbanyak dapet satu warna masing-masing. Sisanya digabung jadi "Lainnya" warna netral.
- Warna nempel ke project dan disimpan. Kalau ada project baru masuk lima besar, dia ambil warna project yang keluar. Yang lain nggak berubah.
- Lima besar dihitung terpisah buat pengunjung, supaya posisi kosong nggak ngebocorin adanya repo private.

### Kompas keramaian

- Rasio = rata-rata view per hari di 7 hari terakhir, dibagi rata-rata 28 hari sebelumnya. Hari ini nggak dihitung karena belum selesai.
- Sudut jarum = `log2(rasio)` dibatasi -1 sampai 1, dikali 120 derajat. Tegak lurus ke atas artinya biasa aja, kiri sepi, kanan rame.
- Tampilin juga tulisannya, misalnya "1,3x dari biasanya".
- Butuh minimal 14 hari data sebelum 7 hari terakhir. Kalau kurang, tulis "Datanya belum cukup" dan jarum nggak ditampilin.
- Kalau tersedia 14–27 hari dari 28 hari pembanding, pakai rata-rata hari yang ada. Hari dengan 0 view ikut dihitung, hari tanpa data nggak ikut.
- Kalau rata-rata sebelumnya 0: ada view berarti paling rame, nggak ada view berarti paling sepi. Rasionya nggak ditulis.

### Catatan tempel

Jumlah project yang punya minimal 1 view di 7 hari terakhir.

### Graph gabungan

- Isinya node dari lima project teratas, satu warna satu project.
- Tentukan lima besar dari view lifetime sebelum cek ketersediaan graph. Lewati yang belum punya graph tanpa mengambil pengganti dari peringkat berikutnya. Tunjukkan daftar yang belum terhubung cuma ke pemilik.
- Pakai node tingkat file dari jenis `app`. Maksimal sekitar 600 node buat Home, dibagi sesuai ukuran project, ambil yang paling banyak hubungannya.
- Node **coklat** = teknologi yang dipakai minimal dua project, misalnya React. Garisnya nyambung ke file yang makai. Ini yang bikin graph antar project beneran nyatu.
- Jangan bikin garis palsu antar project. Kalau nggak ada teknologi yang sama, project cukup ditata berdekatan sampai kelihatan satu gumpalan.
- Posisi node dihitung sekali lalu disimpan, jadi tampilannya nggak berubah tiap halaman dibuka.
- Yang dikirim ke pengunjung cuma posisi, ukuran, warna, dan garis dari repo public. Nggak ada nama, ID asli, atau lokasi file.

## 3. Graph dari Graphify

Dites pakai Graphify **0.9.136** (paket `graphifyy`, `schema_version` 1). Kunci versi ini di project, dan tolak `schema_version` yang belum dikenal dengan pesan yang jelas.

Isi `graphify-out/graph.json`:

```
{
  directed, multigraph, graph: { schema_version, graphify_version },
  nodes: [...], links: [...], hyperedges: [...], built_at_commit
}
```

| Node | Arti |
|---|---|
| `id` | Pengenal, unik dalam satu project |
| `label` | Nama tampilan |
| `file_type` | `code`, `document`, `concept`, `rationale` |
| `source_file`, `source_location` | Lokasi, misalnya `src/a.ts` dan `L159`. Bisa kosong |
| `community`, `community_name` | Kelompok |

| Garis | Arti |
|---|---|
| `source`, `target` | Dari, ke |
| `relation` | `imports`, `imports_from`, `calls`, `contains`, `re_exports`, dan lain-lain |
| `confidence` | `EXTRACTED` (tertulis di kode) atau `INFERRED` (hasil tebakan) |

Hal yang gampang salah:
- Nama daftarnya `links`, bukan `edges`.
- `directed` bernilai `false`, tapi arah `source` ke `target` tetap penting. Hasil dampak salah total kalau arahnya diabaikan.
- Nomor `community` bisa berubah tiap graph dibikin ulang. Jangan pakai nomor itu buat nyimpen warna atau nama bagian.
- Field yang diawali `_` itu data internal Graphify. Buang sebelum dikirim.
- Di contoh repo yang dites, 501 dari 906 node berasal dari file konfigurasi.

### Jenis node

Tentuin waktu impor dari `source_file`:

| Jenis | Aturan | Di halaman Graph |
|---|---|---|
| `app` | Selain yang di bawah | Tampil |
| `test` | Folder atau nama file test | Tampil, ada tombol buat nyembunyiin |
| `docs` | `file_type` bernilai `document` | Tampil |
| `config` | `package.json`, `tsconfig*.json`, file YAML, `*.config.*`, dan sejenisnya | Disembunyiin di awal |
| `external` | Library luar atau node tanpa `source_file` | Disembunyiin di awal |

### Dampak

Telusuri garis **mundur** dari node yang dipilih, default 2 langkah. Garis `contains` nggak ikut. Hasilnya harus sama dengan `graphify affected "<node>"` pada graph yang sama.

Tampilin langkah ke berapa dan garis apa yang bikin tiap node kena. Kalau jalurnya lewat garis `INFERRED`, tandai "perkiraan".

### Riwayat

Graphify udah punya riwayat sendiri, jadi jangan bikin dari nol:

```
graphify update . --history            # simpan kondisi sekarang ke riwayat
graphify history at-commit <sha>       # graph persis di commit itu
graphify history timeline <node>       # riwayat satu node
```

- Buat project lama: checkout beberapa commit dari yang tertua ke terbaru di **git worktree terpisah**, lalu jalanin `graphify update . --history --force` di tiap commit. Jangan pernah checkout di folder kerja pemilik.
- Default ambil maksimal 50 commit yang jaraknya rata.
- `history.json` cepat gede: 2,2 MB buat 5 commit di repo contoh. Kirim per commit, jangan kirim filenya utuh tiap kali.
- Simpan satu snapshot terkompresi per commit. Hasil ukur pemilik di repo contoh dengan 1.330 node sekitar 53 KB per snapshot, atau sekitar 53 MB untuk 1.000 commit dengan ukuran serupa, di luar indeks dan data lain. Ukur ulang di project pemilik pada Tahap 5.

## 4. graph-sync

- Dipicu git hook `post-commit`, `post-merge` (buat `git pull`), dan `post-rewrite` (buat `git pull --rebase`). Ada juga perintah manual buat cadangan.
- Hook bawaan Graphify nggak nulis riwayat. Jadi pasang hook graph-sync aja yang jalanin `graphify update . --history` lalu ngirim. Jangan pasang dua-duanya, nanti kerjanya dobel.
- Kalau udah ada hook lain di project itu, tambahin tanpa nimpa.
- Jalan di latar belakang, jadi commit dan pull nggak nunggu.
- `POST` ke dashboard dengan key di header. Isi: alamat repo, commit, waktu commit, versi Graphify, node, garis, dokumen, dan daftar dependensi.
- Commit yang sama dikirim dua kali nggak boleh bikin data dobel.
- Repo dikenali dari git remote `origin`. Kalau nggak ada atau nggak cocok, berhenti dengan pesan jelas.
- Kalau dashboard mati, kiriman dicoba lagi di pemicu berikutnya.

## 5. Stack

Baca langsung dari file dependensi (`package.json`, `requirements.txt`, `pyproject.toml`, `composer.json`, `pubspec.yaml`, `go.mod`, dan lain-lain), ditambah data bahasa dari GitHub. Jangan nebak dari isi graph. Tiap item harus bisa nunjukin file asalnya.

## 6. Data yang disimpan

Nama dan bentuk tabel final diusulin agent di tahap 2. Yang wajib ada:

| Entitas | Isi |
|---|---|
| Repo | ID GitHub, nama, deskripsi, public atau private, waktu verifikasi visibilitas terakhir yang berhasil, status arsip, warna |
| Traffic harian | repo, tanggal, jenis, jumlah, unique |
| Penarikan | waktu, repo, rentang tanggal, berhasil atau gagal, pesan error |
| Snapshot graph | repo, commit, waktu, versi Graphify, isi graph terkompresi |
| Dokumen project | repo, jenis (README, DECISIONS, STATUS), isi, commit |
| Stack | repo, nama, versi, kategori, file asalnya |
