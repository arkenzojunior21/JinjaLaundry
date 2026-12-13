## Commit dan push otomatis

- Setelah setiap tugas yang mengubah repositori selesai dan pemeriksaan yang relevan lulus, lakukan commit dan push tanpa menunggu perintah tambahan. Patuhi permintaan khusus seperti hanya commit, jangan push, atau tetap lokal. Jangan buat commit kosong.
- Periksa branch, upstream, URL push, status, diff staged dan unstaged, serta file baru. Stage hanya perubahan tugas ini. Pisahkan hunk campuran dan jaga pekerjaan lain tetap utuh. Jangan sertakan rahasia atau kredensial.
- Gunakan identitas Git pengguna yang sudah dikonfigurasi. Periksa `git var GIT_AUTHOR_IDENT` dan `git var GIT_COMMITTER_IDENT`. Verifikasi akun GitHub yang dipakai untuk push secara terpisah sesuai metode autentikasi remote. Untuk checkout milik Junior, gunakan akun `arkenzojunior21`. Jangan mengganti konfigurasi global atau menambahkan agen sebagai co-author.
- Periksa `git diff --cached`, jalankan tes sesuai perubahan, dan tulis pesan commit singkat sesuai gaya proyek. Push ke upstream branch aktif. Periksa seluruh rentang commit terhadap remote terkini. Jika ada commit lama di luar tugas, minta konfirmasi sekali sebelum ikut mengirimnya.
- Jika tes gagal, perbaiki dan uji kembali. Bila terhambat oleh autentikasi, tujuan yang tidak jelas, atau konflik, jelaskan kendala dan status pekerjaan. Jangan force-push, mengubah riwayat, atau memindahkan tag tanpa instruksi eksplisit.
- Verifikasi hash di remote setelah push. Laporkan branch, hash pendek, pesan commit, hasil tes, status push dan perubahan lokal yang tersisa.

# Preferensi ERD

Gunakan ERD Jinja Laundry di `docs/ERD-Jinja-Laundry.drawio` sebagai contoh tata letak yang disukai. Buat satu halaman draw.io yang dapat diedit dengan notasi Chen. Pakai nama tabel dan kolom dari skema database, garis bawahi kunci primer, dan tampilkan kardinalitas di dekat garis relasinya.

Letakkan entitas yang sering terhubung berdekatan. Kelompokkan oval atribut di sekitar tabelnya dan pendekkan garis selama label, bentuk, dan konektor masih terbaca. Sisakan ruang untuk menghindari tabrakan atau persilangan. Pangkas margin luar setelah susunan selesai, lalu periksa diagram pada tampilan satu halaman.
