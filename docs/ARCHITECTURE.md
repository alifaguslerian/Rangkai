# Arsitektur

Dokumen ini ngunci **bagian dan batasnya**, bukan tech stack. Stack diusulin agent di tahap 1 lalu disetujui pemilik.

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
nama-project/
├─ AGENTS.md
├─ README.md            # dibikin di tahap 7
├─ .env.example
├─ .gitignore
├─ docs/
│  ├─ PRD.md
│  ├─ ARCHITECTURE.md
│  ├─ DATA.md
│  ├─ UI.md
│  ├─ TASKS.md
│  ├─ DECISIONS.md
│  ├─ STATUS.md
│  └─ desain/home.jpg
├─ web/                 # halaman dan API
├─ collector/
├─ graph-sync/
├─ database/            # struktur tabel
└─ tests/
```

Folder kode boleh disesuaiin sama stack yang dipilih, asal batas keempat bagian tetap jelas.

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

### Hasil tahap 1 (diisi agent setelah disetujui pemilik)

| Bagian | Pilihan | Alasan singkat | Alternatif yang ditolak |
|---|---|---|---|
| Bahasa dan framework | | | |
| Database | | | |
| Library graph | | | |
| Hosting dan jadwal | | | |
| Login | | | |

## Keandalan

- Kalau jadwal harian gagal, penarikan dicoba lagi waktu pemilik buka dashboard dan data terakhir udah lebih dari 24 jam.
- Pemilik dapet peringatan kalau penarikan terakhir yang berhasil lebih dari 3 hari lalu. Lewat 14 hari, datanya hilang permanen.
- Satu repo gagal nggak boleh ngehentiin repo lain.
- Kalau dashboard mati, `git commit` dan `git pull` pemilik tetap normal.

## Keamanan

- Ada dua tingkat akses: pengunjung dan pemilik. Aturannya di tabel `PRD.md`.
- Penyaringan data private dilakuin **di server**. Jangan ngirim semua data lalu disembunyiin di tampilan.
- Yang private termasuk total gabungan, jumlah project, daftar bahasa, dan node graph.
- Kalau status public atau private sebuah repo belum jelas, anggap private.
- Token GitHub cuma dibaca di server. Pakai fine-grained token, akses baca aja.
- Endpoint kirim graph dan endpoint jadwal masing-masing pakai key sendiri, terpisah dari password login.
- graph-sync cuma ngirim data graph, README, `DECISIONS.md`, `STATUS.md`, dan daftar dependensi. Isi kode dan `.env` nggak pernah dikirim.
- README dibersihin dari script sebelum ditampilin.
- `.gitignore` udah nyakup `.env`, database lokal, dan `graphify-out/` sebelum commit pertama.