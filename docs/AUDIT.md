# Audit lokal sebelum rilis

Patokan audit ini commit `01ad6fd`. Semua 28 commit memuat satu nama dan satu alamat email langsung di metadata penulis dan pembuat commit. Siapa pun yang dapat membaca riwayat Git bisa melihat keduanya. Kalau ingin menyamarkan alamat untuk commit berikutnya, pakai email `noreply` GitHub di konfigurasi Git lokal. Riwayat lama tetap utuh.

## Cakupan dan hasil

- `git rev-list --all` dan `git cat-file --batch-all-objects` menemukan 429 objek lokal, terdiri dari 28 commit, 140 tree dan 261 blob. Pemeriksaan mencakup 132 jalur sepanjang riwayat, termasuk 131 file pada commit patokan.
- Pemindaian lokal membandingkan isi file dan commit dengan lima nilai rahasia di konfigurasi lokal. Tidak ada yang cocok. Pemeriksaan pola token, kunci privat, URL berkredensial, alamat database dan string acak juga tidak menemukan kredensial nyata.
- Pemeriksaan identitas mencakup email, nama akun, jalur folder pribadi, nomor telepon dan angka 16 digit. Di luar metadata Git, temuan yang ditinjau berasal dari alamat remote SSH, data tes, nama variabel dan jalur aplikasi.
- Mockup `docs/desain/home.jpg` memakai profil contoh. Pemeriksaan visual serta pengecekan EXIF dan XMP tidak menemukan identitas pribadi. Kedua screenshot demo hanya berisi data fiktif dan tidak memuat EXIF atau XMP. SVG tekstur tidak memuat metadata atau skrip.
- `git ls-files -ci --exclude-standard` tidak menemukan file terlacak yang masuk aturan pengabaian. `git check-ignore` mengonfirmasi sembilan contoh yang diabaikan, meliputi konfigurasi rahasia, kunci, database, ekspor, data lokal, graph dan file sementara. `.env.example` tetap terlacak. Git juga mengabaikan `backup.json` dan `rakitin-*.json.gz`. Simpan backup di luar repo.

## Batas pemeriksaan

Pemindaian berbasis pola bisa melewatkan rahasia tersandi atau data pribadi tanpa penanda. Audit ini hanya mencakup objek Git lokal saat pemeriksaan. Perubahan berikutnya, file yang belum dilacak, salinan di layanan lain dan log deployment perlu dicek terpisah. Sebelum push, periksa isi staging dan setiap tangkapan layar baru.
