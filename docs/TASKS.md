# Tugas

Kerjain berurutan, satu tahap sekali jalan.

- **Sebelum mulai tahap:** jelasin rencananya ke pemilik, tanya yang perlu diputusin, tunggu OK.
- **Selesai tahap:** tunjukin hasil dan bukti syarat selesai, update `STATUS.md`, tunggu OK.

## Tahap 1: Pilih tech stack

- [x] Baca semua dokumen di `docs/` dan lihat `docs/desain/home.jpg`.
- [x] Usulin stack sesuai syarat di `ARCHITECTURE.md`, plus satu alternatif dan bedanya.
- [x] Sebutin hal yang masih ambigu atau bertentangan di dokumen.
- [x] Setelah disetujui, isi tabel di `ARCHITECTURE.md` dan catat di `DECISIONS.md`.

**Selesai kalau:** tiap syarat dijawab dan pemilik setuju. Belum ada kode fitur.

## Tahap 2: Penarik data

Paling mendesak. Hari yang udah lewat 14 hari nggak bisa balik.

- [x] Kerangka project, `.gitignore`, `.env.example`.
- [x] Tabel repo, traffic harian, penarikan.
- [x] Perintah tarik data manual. **Jalanin dari laptop langsung ke Neon secepatnya**, jangan nunggu web atau deploy.
- [x] Cek visibilitas tiap penarikan. Uji status private, belum diketahui, dan verifikasi public yang melewati 48 jam.
- [x] Export dan import statistik, termasuk perintah backup manual ke folder laptop di luar repo.
- [x] Siapkan konfigurasi cron harian, endpoint terproteksi, dan logika cek keterlambatan di server. Uji lokal.
- [x] Setelah pemilik OK deploy, aktifkan jadwal di hosting dengan Neon yang sama.
- [x] Buktikan minimal satu eksekusi otomatis lewat log Vercel dan catatan penarikan Neon. Uji manual tidak dihitung.
- [x] Test buat aturan simpan di `DATA.md`.

**Selesai kalau:**
- Dijalanin dua kali berturut-turut, totalnya nggak dobel.
- Angka 14 hari satu repo sama dengan halaman Traffic di GitHub.
- Satu repo dibikin gagal, repo lain tetap ketarik.
- Export lalu import ke database kosong hasilnya sama.
- Jadwal kebukti jalan sendiri minimal sekali.

## Tahap 3: Home

- [x] Login. Sandi permanen diatur pemilik sebelum digunakan.
- [x] Setelah login pemilik, sambungkan cek umur data, penarikan ulang setelah 24 jam, dan peringatan setelah 3 hari.
- [x] Profil, total, rentang waktu, batang harian, kompas, catatan tempel, project.
- [x] Versi pengunjung dan versi pemilik, tombol "Tarik sekarang" khusus pemilik. Uji batas 48 jam termasuk saat collector mati.
- [x] Tempat graph disiapin, tapi graph-nya dipasang di tahap 5.
- [x] Pemilik meninjau tampilan adaptif dan membandingkan dengan desain.

**Selesai kalau:**
- Dibandingin sebelahan sama `docs/desain/home.jpg`, pemilik bilang cocok.
- Total di Home sama dengan jumlah di database.
- Respons buat pengunjung dicek langsung: nggak ada nama, angka, atau jumlah repo private.
- Token nggak ada di apa pun yang diterima browser.
- Dicek di layar laptop dan HP.

## Tahap 4: Detail project

- [x] Contoh tampilan disetujui pemilik dulu.
- [x] Identitas, statistik, struktur folder, README.
- [x] Deteksi stack.

**Selesai kalau:** dicoba di 3 repo dengan stack berbeda, tiap item stack bisa nunjukin file asalnya, dan alamat detail repo private ngasih "nggak ketemu" ke pengunjung.

## Tahap 5: Graph

Kerjain per bagian, tiap bagian ditunjukin ke pemilik:

- [x] **5a. graph-sync** dan endpoint penerima, plus perintah buat hubungin project.
- [x] **5a.** Ukur ulang ukuran snapshot terkompresi per commit di project pemilik. Uji backup statistik otomatis mingguan ke luar repo tanpa bergantung pada aktivitas Git.
- [x] **5b. Halaman Graph.** Contoh tampilan disetujui dulu. Tampilan semua node, tampilan per bagian, klik node, pencarian, tombol config dan library.
- [x] **5c. "Kalau ini diubah?"** dan tombol salin.
- [x] **5d. Graph gabungan** dipasang di Home. Uji lima besar lifetime tanpa pengganti dan info graph yang belum ada khusus pemilik.

**Selesai kalau:**
- Commit dan `git pull` sama-sama bikin graph ke-update, dites di Windows.
- Dashboard dimatiin, `git commit` tetap berhasil.
- Isi kiriman dicek: nggak ada kode sumber atau `.env`.
- Hasil dampak buat 5 node sama dengan `graphify affected`.
- Lancar digeser dan di-zoom di project terbesar pemilik.
- Graph yang diterima pengunjung nggak punya nama file, ID asli, atau node dari repo private.

## Tahap 6: Paket konteks dan riwayat

- [x] Paket konteks, target maksimal 4.000 token.
- [x] Perintah buat nambahin `DECISIONS.md`, `STATUS.md`, dan aturan agent ke project lain, tanpa nimpa file yang udah ada.
- [x] Bahas cara menjaga posisi node dengan pemilik sebelum implementasi riwayat. Rekonstruksi riwayat project lama dan slider riwayat.
- [x] Ukur token.

**Cara ukur token:** pilih 3 tugas kecil di satu project. Kerjain masing-masing dua kali di sesi baru, model yang sama: sekali tanpa graph, sekali dengan graph dan aturan `AGENTS.md`. Catat token, file yang dibaca, dan hasilnya bener atau nggak. Jangan pakai angka dari `graphify benchmark`, karena pembandingnya "baca seluruh isi project".

**Selesai kalau:** hasil ukur ada di `STATUS.md`. AI lain bisa menjelaskan project dan progres dari paket saja, lalu menjawab dampak file X dengan akses folder project dan petunjuk `graphify affected` dari paket.

## Tahap 7: Siap dipakai orang lain

- [ ] README: apa ini, tangkapan layar, cara jalanin lokal, cara deploy, izin token.
- [ ] Lisensi dipilih pemilik.
- [ ] Data contoh buat nyoba tanpa token, ditandai jelas sebagai contoh.
- [ ] Cek seluruh riwayat git dari token dan data pribadi.

**Selesai kalau:** dari folder kosong dan akun GitHub lain, aplikasi jalan cuma dengan ngikutin README.
