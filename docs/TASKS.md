# Tugas

Kerjain berurutan, satu tahap sekali jalan.

- **Sebelum mulai tahap:** jelasin rencananya ke pemilik, tanya yang perlu diputusin, tunggu OK.
- **Selesai tahap:** tunjukin hasil dan bukti syarat selesai, update `STATUS.md`, tunggu OK.

## Tahap 1: Pilih tech stack

- [ ] Baca semua dokumen di `docs/` dan lihat `docs/desain/home.jpg`.
- [ ] Usulin stack sesuai syarat di `ARCHITECTURE.md`, plus satu alternatif dan bedanya.
- [ ] Sebutin hal yang masih ambigu atau bertentangan di dokumen.
- [ ] Setelah disetujui, isi tabel di `ARCHITECTURE.md` dan catat di `DECISIONS.md`.

**Selesai kalau:** tiap syarat dijawab dan pemilik setuju. Belum ada kode fitur.

## Tahap 2: Penarik data

Paling mendesak. Hari yang udah lewat 14 hari nggak bisa balik.

- [ ] Kerangka project, `.gitignore`, `.env.example`.
- [ ] Tabel repo, traffic harian, penarikan.
- [ ] Perintah tarik data manual. **Jalanin sekali di lokal secepatnya**, jangan nunggu deploy.
- [ ] Export dan import data statistik.
- [ ] Jadwal harian di hosting. Deploy setelah pemilik OK, lalu pindahin data lokal lewat export dan import.
- [ ] Test buat aturan simpan di `DATA.md`.

**Selesai kalau:**
- Dijalanin dua kali berturut-turut, totalnya nggak dobel.
- Angka 14 hari satu repo sama dengan halaman Traffic di GitHub.
- Satu repo dibikin gagal, repo lain tetap ketarik.
- Export lalu import ke database kosong hasilnya sama.
- Jadwal kebukti jalan sendiri minimal sekali.

## Tahap 3: Home

- [ ] Login.
- [ ] Profil, total, rentang waktu, batang harian, kompas, catatan tempel, project.
- [ ] Versi pengunjung dan versi pemilik.
- [ ] Tempat graph disiapin, tapi graph-nya dipasang di tahap 5.

**Selesai kalau:**
- Dibandingin sebelahan sama `docs/desain/home.jpg`, pemilik bilang cocok.
- Total di Home sama dengan jumlah di database.
- Respons buat pengunjung dicek langsung: nggak ada nama, angka, atau jumlah repo private.
- Token nggak ada di apa pun yang diterima browser.
- Dicek di layar laptop dan HP.

## Tahap 4: Detail project

- [ ] Contoh tampilan disetujui pemilik dulu.
- [ ] Identitas, statistik, struktur folder, README.
- [ ] Deteksi stack.

**Selesai kalau:** dicoba di 3 repo dengan stack berbeda, tiap item stack bisa nunjukin file asalnya, dan alamat detail repo private ngasih "nggak ketemu" ke pengunjung.

## Tahap 5: Graph

Kerjain per bagian, tiap bagian ditunjukin ke pemilik:

- [ ] **5a. graph-sync** dan endpoint penerima, plus perintah buat hubungin project.
- [ ] **5b. Halaman Graph.** Contoh tampilan disetujui dulu. Tampilan semua node, tampilan per bagian, klik node, pencarian, tombol config dan library.
- [ ] **5c. "Kalau ini diubah?"** dan tombol salin.
- [ ] **5d. Graph gabungan** dipasang di Home.

**Selesai kalau:**
- Commit dan `git pull` sama-sama bikin graph ke-update, dites di Windows.
- Dashboard dimatiin, `git commit` tetap berhasil.
- Isi kiriman dicek: nggak ada kode sumber atau `.env`.
- Hasil dampak buat 5 node sama dengan `graphify affected`.
- Lancar digeser dan di-zoom di project terbesar pemilik.
- Graph yang diterima pengunjung nggak punya nama file, ID asli, atau node dari repo private.

## Tahap 6: Paket konteks dan riwayat

- [ ] Paket konteks, target maksimal 4.000 token.
- [ ] Perintah buat nambahin `DECISIONS.md`, `STATUS.md`, dan aturan agent ke project lain, tanpa nimpa file yang udah ada.
- [ ] Rekonstruksi riwayat project lama dan slider riwayat.
- [ ] Ukur token.

**Cara ukur token:** pilih 3 tugas kecil di satu project. Kerjain masing-masing dua kali di sesi baru, model yang sama: sekali tanpa graph, sekali dengan graph dan aturan `AGENTS.md`. Catat token, file yang dibaca, dan hasilnya bener atau nggak. Jangan pakai angka dari `graphify benchmark`, karena pembandingnya "baca seluruh isi project".

**Selesai kalau:** hasil ukur ada di `STATUS.md`, dan AI lain yang cuma dikasih paket konteks bisa jawab tiga pertanyaan di `PRD.md` bagian "Ukuran berhasil".

## Tahap 7: Siap dipakai orang lain

- [ ] README: apa ini, tangkapan layar, cara jalanin lokal, cara deploy, izin token.
- [ ] Lisensi dipilih pemilik.
- [ ] Data contoh buat nyoba tanpa token, ditandai jelas sebagai contoh.
- [ ] Cek seluruh riwayat git dari token dan data pribadi.

**Selesai kalau:** dari folder kosong dan akun GitHub lain, aplikasi jalan cuma dengan ngikutin README.