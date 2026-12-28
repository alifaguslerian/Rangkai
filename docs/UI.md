# UI

Acuan utama: `docs/desain/home.jpg`, dipilih pemilik. Ikutin tata letak, warna, font, dan komponennya. Kalau gambar dan dokumen ini beda, ikutin bagian "Yang dibenerin dari gambar".

## Suasana

Lembar catatan pengamatan: kertas krem, tinta gelap, graph digambar kayak hasil riset. Satu tema aja, nggak ada versi gelap.

- Nggak ada kotak card, bayangan, atau gradien. Isi dipisah pakai jarak.
- Satu-satunya benda yang "nempel" di kertas itu catatan tempel.
- Banyak ruang kosong di kiri dan bawah. Yang rame cuma graph.

## Warna

Diukur dari gambar.

| Nama | Kode | Dipakai buat |
|---|---|---|
| Kertas | `#F5EFE3` | Latar semua halaman |
| Tinta | `#1F1A14` | Teks utama, angka, avatar |
| Tinta redup | `#595146` | Bio, bahasa, keterangan, tanggal |
| Biru | `#7498D6` | Project |
| Toska | `#6EBBA9` | Project |
| Oranye | `#F4A351` | Project |
| Merah | `#E98375` | Project |
| Ungu | `#B079B0` | Project |
| Coklat | `#AA9486` | Teknologi yang dipakai bareng, dan "Lainnya" di batang |
| Emas | `#BB9254` | Kompas |
| Kertas catatan | `#E5CFA8` | Catatan tempel |
| Selotip | `#DFC7A5` | Selotip di catatan |

Tambahan buat halaman Graph: hijau `#85B382` dan kuning `#F4BE51`.

**Penting:** warna project dan emas terlalu pucat buat teks di atas krem, kontrasnya cuma 1,5 sampai 3. Pakai buat titik, garis, dan node aja. Semua teks pakai Tinta atau Tinta redup.

## Font

- **Sora** buat semua teks.
- **IBM Plex Mono** cuma buat catatan tempel. Di gambar fontnya hasil generate, ini yang paling mirip.
- Simpan file font di project, jangan ambil dari server luar.

Ukuran acuan di layar 1440px:

| Teks | Ukuran | Tebal |
|---|---|---|
| Total view | 92px, jarak huruf rapat | 700 |
| Total clone | 46px | 600 |
| Angka per project | 24px | 600 |
| Nama project, nama pemilik | 17px | 600 |
| Keterangan total | 18px | 400 |
| Teks lain | 14 sampai 15px | 400 |

## Halaman Home

```
┌───────────────────────────────────────────────────────┐
│ (N) Nama             ·  ·   ·       Data terakhir...  │
│     Bio            · graph  · ·     14 · 90 · 1th · ∞ │
│                  ·  gabungan  · ·                     │
│ 4.398           · ·  nyatu di  ·  ·                   │
│ view sejak...    ·  tengah  · ·                       │
│ 1.129              ·  ·  ·  ·                         │
│ clone               · ·  ·                            │
│ (kompas) [catatan]    ·  ·                            │
│ ╷╷╷│╷╷╷╷││╷╷╷╷╷│╷╷╷╷╷╷╷│││╷╷╷╷╷╷╷││││╷╷╷╷╷╷╷╷╷╷╷╷╷╷╷ │
│     1 Jan      1 Feb      1 Mar      1 Apr            │
│ ●            ●            ●            ●            ● │
│ project 1    project 2    project 3    project 4   ...│
└───────────────────────────────────────────────────────┘
```

### Graph gabungan
- Pakai lima besar berdasarkan view lifetime. Kalau ada yang belum punya graph, lewati tanpa pengganti. Pemilik bisa lihat nama project yang belum terhubung, termasuk saat semuanya belum punya graph.
- Satu gumpalan besar di tengah, agak ke kanan, ukurannya sekitar separuh lebar layar. Beberapa gugusan kecil nyebar di pinggir.
- Garis tipis dan melengkung, warnanya ngikutin project. Node bulat penuh, makin banyak hubungan makin gede.
- Bagian bawahnya numpuk dikit sama batang harian. Itu cuma hiasan, bukan data.
- Teks di kiri dan kanan atas harus tetap kebaca. Graph nggak boleh nutupin.
- Ada keterangan kecil buat warna coklat: "Coklat: teknologi yang dipakai bareng".
- Pemilik: sorot node buat lihat nama, klik buat pindah ke halaman Graph project itu.
- Pengunjung: diam, tanpa nama, nggak bisa diklik.

### Batang harian
- Pilihan 14 hari, 90 hari, 1 tahun, dan semua cuma mengubah grafik batang. Angka lifetime dan urutan project tetap.
- Selebar layar. Tiap batang garis tipis dengan titik di ujung tiap bagian project.
- Garis dasar tipis di bawah, tanggal tiap awal bulan.
- Sorot satu batang: muncul tanggal dan angka per project.

### Kompas
- Dua lingkaran tipis, garis ukur keliling, jarum panah. Semua warna emas.
- Arti jarumnya di `DATA.md`. Judul: "Keramaian traffic". Di bawahnya angka, misalnya "1,3x dari biasanya".

### Catatan tempel
- Kertas miring sekitar 3 derajat, selotip di pojok kanan atas, bayangan tipis.
- Isi: "Catatan: 5 project aktif minggu ini".

### Lima project
- Titik warna, nama, bahasa, lalu view dan clone. Klik buat buka detail.
- Di bawahnya daftar semua project yang bisa dicari dan diurutin, muncul kalau project-nya lebih dari lima.

### Yang dibenerin dari gambar

| Di gambar | Yang bener |
|---|---|
| Angka `2,405` dan `953` di batang | Total view hari itu, format `2.405` |
| Graph punya lebih dari 5 warna | Satu warna satu project, plus coklat |
| Teks campur Inggris | Semua Indonesia |
| "Daily activity stems" | "View per hari" |
| "Traffic Intensity" | "Keramaian traffic" |
| "Observation: 5 Active Nodes" | "Catatan: 5 project aktif minggu ini" |

## Halaman Detail project

Gaya sama. Urutan dari atas: identitas, statistik, stack dan struktur folder, README. Isi lengkapnya di `PRD.md`.

- Grafiknya batang bertitik yang sama, pakai warna project itu.
- Tombol "Buka graph" dan "Paket konteks" cuma ada kalau login.

## Halaman Graph

- Latar krem yang sama, graph hampir sepenuh layar.
- **Tampilan awal: semua node langsung muncul.** Config dan library disembunyiin, ada tombol buat munculin.
- **Tombol pindah ke tampilan per bagian:** satu kotak per bagian, klik buat buka isinya. Nama bagian bisa diganti pemilik.
- Di sini warna artinya **bagian**, bukan project. Tujuh bagian terbesar dapet warna biru, toska, oranye, merah, ungu, hijau, kuning. Sisanya pakai warna yang sama dengan nada lebih muda. Coklat tetap buat library.
- Klik node: node itu dan tetangganya jelas, sisanya redup. Panel samping nampilin lokasi file, link GitHub, dipakai siapa, dan makai apa.
- **"Kalau ini diubah?"**: nyalain semua yang kena, langkah 1 dan 2 dibedain, daftar per file di panel, test dipisah. Yang perkiraan pakai garis putus-putus.
- **Salin**: daftar file, baris, dan alasannya buat dikasih ke agent.
- **Riwayat**: slider per commit. Yang nambah dan hilang ditandai, node lain nggak pindah posisi.
- Pencarian nama file, fungsi, atau bagian.

## Halaman Paket konteks

Pratinjau isi, perkiraan jumlah token, tombol salin dan download `.md`.

## HP dan aksesibilitas

- Di HP urutannya: profil, total, graph, kompas dan catatan, batang (bisa digeser), project.
- Halaman Graph di HP utamain daftar, bukan kanvas.
- Semua info di graph juga bisa dibaca lewat daftar atau panel, dan bisa dipakai lewat keyboard.
- Warna selalu ditemenin nama atau label.
- Kalau perangkat minta gerakan dikurangin, animasi dimatiin.

## Keadaan yang wajib ada

| Keadaan | Yang ditampilin |
|---|---|
| Baru dipasang | "Data mulai kekumpul dari {tanggal}" |
| Home belum punya graph sama sekali | Tata letak tetap rapi tanpa graph |
| Project belum punya graph | Perintah yang perlu dijalanin, siap disalin |
| Data kompas belum cukup | "Datanya belum cukup" |
| Project cuma satu atau dua | Kolom project nggak kelihatan bolong |
| Traffic repo private ditolak | "Butuh GitHub Pro buat repo private", cuma buat pemilik |
| Token salah atau kedaluwarsa | Izin yang kurang dan cara benerinnya, cuma buat pemilik |
| Penarikan telat | Kapan terakhir berhasil. Tombol "Tarik sekarang" selalu tersedia buat pemilik, termasuk saat data masih baru |
| Ada tanggal tanpa data | Celah di batang, bukan angka 0 |
