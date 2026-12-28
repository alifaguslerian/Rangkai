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

## Format keputusan baru

```
### D-0xx: judul
Tanggal:
Keputusan:
Alasan:
Alternatif yang ditolak:
Ditinjau ulang kalau:
```