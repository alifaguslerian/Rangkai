# AGENTS.md

Aturan kerja buat AI agent apa pun yang ngerjain repo ini. "Pemilik" di semua dokumen artinya orang yang nyuruh lu.

## Project ini apa

Web dashboard GitHub pribadi, isinya dua hal:

1. **Statistik lifetime**: view dan clone semua repo, disimpan terus supaya nggak hilang setelah 14 hari.
2. **Peta project**: graph isi kode, dampak kalau sesuatu diubah, stack yang dipakai, dan paket konteks buat pindah ke AI lain.

Repo ini public. Orang lain bisa clone lalu jalanin salinan sendiri buat akun mereka.

## Urutan baca

1. `docs/STATUS.md`: posisi terakhir dan langkah berikutnya
2. `docs/TASKS.md`: tahap yang lagi jalan
3. `docs/DECISIONS.md`: keputusan yang udah disepakati
4. Sesuai kebutuhan tahap itu: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATA.md`, `docs/UI.md`, `docs/desain/home.jpg`

Jangan baca seluruh kode di awal sesi.

## Diskusi dulu, baru kerja

Project ini dikerjain bareng pemilik. Jangan bikin sesuatu sepihak lalu nyodorin hasil jadinya.

**Wajib nanya dan nunggu OK:**

- Sebelum mulai tiap tahap: jelasin singkat mau bikin apa, gimana caranya, dan pilihan yang perlu diputusin pemilik
- Di akhir tiap tahap: tunjukin hasil dan bukti syarat selesainya, baru boleh lanjut
- Milih atau ganti stack, atau nambah library besar
- Ngubah tampilan dari desain yang udah dipilih
- Ngubah struktur database yang udah ada isinya, atau ngehapus data
- Pakai layanan berbayar
- Push ke GitHub dan deploy
- Nambah apa pun yang nggak ada di rencana

**Boleh jalan sendiri:**

- Benerin bug di tahap yang lagi dikerjain
- Nulis test, ngerapihin kode, dan commit di laptop
- Detail kecil yang gampang dibalikin, asal dicatat di `docs/STATUS.md`

Cara nanya: pakai bahasa santai, satu topik sekali jalan, kasih pilihan plus saran lu dan alasannya. "Oke" buat satu hal bukan berarti oke buat hal lain.

## Kapan pakai skill dan sub-agent

- Di awal pekerjaan dan saat pindah bagian, cek kebutuhan tugas yang lagi dikerjain. Panggil cuma skill yang relevan saat dibutuhkan. Kalau cukup dikerjain langsung, lanjut aja.
- Pakai sub-agent kalau ada bagian yang jelas dan bisa dikerjain mandiri, misalnya review risiko pemulihan data atau investigasi bug terpisah. Pilih peran dan jumlah secukupnya. Jangan panggil semua atau mengulang kerja yang sama.
- Kasih sub-agent batas tugas, file yang boleh diubah, dan hasil yang diharapkan. Aturan privasi dan persetujuan pemilik tetap berlaku. Agent utama cek hasilnya sebelum digabung.

## Sebelum ngubah kode

Kalau `graphify-out/graph.json` udah ada, cari lewat graph dulu:

```
graphify affected "<file atau simbol>"   # apa yang kena kalau ini diubah
graphify callers <fungsi>                # siapa yang manggil
graphify outline <file>                  # daftar simbol plus nomor baris
graphify query "<pertanyaan>"            # cari bagian yang relevan
```

- Buka cuma file dan baris yang ditunjuk hasil di atas.
- Sebut dampaknya sebelum mulai ngedit: file apa yang kena dan kenapa.
- Graph itu petunjuk, bukan bukti. Hubungan lewat URL API, nama event, atau string bisa nggak kebaca, jadi cek juga pakai pencarian teks.
- Kalau graph dan kode beda, kode yang bener. Jalanin `graphify update .`.

## Larangan

- Jangan commit token, password, `.env`, isi database, atau hasil graph.
- Jangan kirim token GitHub ke browser atau nulis token di log.
- Jangan kirim data repo private ke pengunjung yang belum login, termasuk nama dan jumlahnya.
- Jangan nulis username atau nama repo pemilik langsung di kode. Semua lewat konfigurasi.
- Jangan pakai data palsu di halaman jadi. Kalau datanya belum ada, tampilin keadaan kosong.

## Tiap selesai kerja

1. Jalanin test dan pengecekan yang ada.
2. Update `docs/STATUS.md`.
3. Kalau ada keputusan baru dari pemilik, tambahin ke `docs/DECISIONS.md` lengkap sama alasannya.
4. Kalau Graphify udah kepasang, jalanin `graphify update . --history`.

Pisahkan commit lokal per kelompok perubahan yang punya satu tujuan dan bisa ditinjau sendiri. Satukan implementasi dengan tes yang relevan. Periksa isi staging sebelum tiap commit. Pemilik sendiri yang push ke GitHub.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
