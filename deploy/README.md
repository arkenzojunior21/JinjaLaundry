# Publikasi JINJA Laundry

## Menjaga demo lokal

Untuk presentasi, gunakan alur lokal yang sudah dipakai. Seluruh konfigurasi berikut diisi di dashboard hosting. Build Vercel mengambil sumber dari Git dan menulis ke .vercel/output. Database produksi dibuat terpisah dari database presentasi.

## Backend dan database

1. Buat PostgreSQL terkelola dan layanan Node persisten, misalnya Web Service di Render. Gunakan root repositori, Node 24 LTS, build command `npm ci`, dan start command `npm run start:backend`. Backend menjalankan migrasi saat mulai.
2. Pada layanan backend, isi `DATABASE_URL` dengan URL koneksi dari penyedia database, `API_HOST=0.0.0.0`, `NODE_ENV=production`, `JINJA_DEMO=0`, serta `PUBLIC_ORIGIN` dengan alamat HTTPS frontend yang dipilih. Penyedia hosting mengisi `PORT`. Simpan kredensial email dan Midtrans pada backend sesuai integrasi yang hendak diaktifkan. Uji pembayaran dengan sandbox sebelum mengaktifkan transaksi nyata.
3. Catat origin HTTPS backend. Pastikan layanan bisa dijangkau Vercel meski laptop mati.

## Frontend Vercel

1. Impor repositori GitHub JinjaLaundry sebagai proyek Vercel. Pilih root repositori, branch produksi main, dan Node 24. Konfigurasi build berasal dari vercel.json.
2. Pada environment Production isi `JINJA_API_ORIGIN` dengan origin backend dan `JINJA_SITE_ORIGIN` dengan origin frontend utama, keduanya berformat https://hostname tanpa garis miring akhir. Jika memakai domain sendiri, pasang domain pada proyek Vercel dan jadikan sebagai domain utama. Arahkan alias ke domain utama.
3. Jika memakai Preview, isi `JINJA_API_ORIGIN` pada scope Preview dengan backend staging dan database staging. Gunakan domain preview tetap dan samakan PUBLIC_ORIGIN backend staging dengannya agar pengujian login berjalan konsisten.
4. Deploy, lalu periksa beranda, daftar toko, login pelanggan, dan respons /api melalui domain frontend. Periksa juga robots.txt dan sitemap.xml. Gunakan toko dan informasi layanan yang benar-benar tersedia untuk publikasi.

## Google Search Console

1. Masuk ke [Google Search Console](https://search.google.com/search-console/) dengan akun pemilik. Untuk domain sendiri, pilih properti Domain dan pasang TXT dari Google di DNS. Untuk alamat proyek vercel.app, pilih URL prefix dan masukkan URL HTTPS produksi.
2. Untuk verifikasi HTML tag pada properti URL prefix, salin nilai content dari tag Google ke variabel Production `GOOGLE_SITE_VERIFICATION`, deploy ulang, lalu klik Verify. Pertahankan bukti verifikasi.
3. Kirim sitemap.xml melalui menu Sitemaps. Pada URL Inspection, periksa URL beranda, jalankan Test live URL, lalu Request indexing.
4. Pantau halaman terindeks, impresi, klik, dan posisi rata-rata di Performance untuk kueri “JINJA Laundry” dan “laundry web Surabaya”. Pendaftaran dan permintaan indeks tidak menjamin peringkat. Beranda menjadi URL publik utama. Saat menambah halaman toko untuk penelusuran, gunakan URL tersendiri dan isi spesifik seperti area, layanan, tarif, dan jam operasional yang terverifikasi.

Referensi: [Vercel Build Output API](https://vercel.com/docs/build-output-api/v3), [verifikasi kepemilikan Google](https://support.google.com/webmasters/answer/9008080), [panduan SEO Google](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
