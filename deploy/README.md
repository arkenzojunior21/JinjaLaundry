# Publikasi JINJA Laundry

## Menjaga demo lokal

Untuk presentasi, gunakan alur lokal yang sudah dipakai. Seluruh konfigurasi berikut diisi di dashboard hosting. Build Vercel mengambil sumber dari Git dan menulis ke .vercel/output. Database produksi dibuat terpisah dari database presentasi.

## 1. Buat database online di Neon

1. Masuk ke [Neon Console](https://console.neon.tech), pilih paket Free, lalu buat proyek bernama jinja-laundry. Pilih region yang dekat dengan layanan backend. Neon Free dapat digunakan tanpa kartu. [Paket Neon](https://neon.com/pricing)
2. Di dashboard proyek, buka **Connect**, pilih database dan role pemiliknya, lalu salin connection string PostgreSQL lengkap beserta opsi TLS. Untuk satu server Fastify yang juga menjalankan migrasi, pilih koneksi langsung (non-pooled). Aplikasi telah memakai pool koneksi sendiri. [Panduan koneksi Neon](https://neon.com/docs/connect/connect-from-any-app)
3. Simpan nilai tersebut sebagai secret DATABASE_URL pada layanan backend di langkah berikutnya. File .env di laptop tetap menunjuk ke PostgreSQL lokal sehingga data presentasi dan data online terpisah.

## 2. Buat layanan backend

1. Di Render pilih **New → Web Service**, hubungkan GitHub, lalu pilih arkenzojunior21/JinjaLaundry dan branch main. Pilih runtime Node, biarkan Root Directory kosong, isi Build Command dengan `npm ci`, Start Command dengan `npm run start:backend`, dan Health Check Path dengan `/health`. Pilih region dekat Neon. Jika Render meminta kartu dan kamu ingin tanpa kartu, tunda langkah ini atau gunakan host Node persisten yang dapat kamu akses dengan konfigurasi setara. [Panduan Web Service Render](https://render.com/docs/web-services)
2. Pada **Environment**, isi DATABASE_URL dari Neon, NODE_VERSION=24, API_HOST=0.0.0.0, NODE_ENV=production, JINJA_DEMO=0 dan PUBLIC_ORIGIN dengan origin HTTPS frontend tujuan. PORT mengikuti nilai dari hosting. Jika domain Vercel belum diketahui, selesaikan pengaturan frontend di langkah 3, lalu perbarui PUBLIC_ORIGIN dan deploy ulang backend sebelum menguji login.
3. Deploy backend. Migrasi membuat tabel di Neon saat backend mulai. Simpan alamat HTTPS backend lalu buka /health di alamat itu. Respons HTTP 200 menandakan layanan dapat mengakses database. Untuk pembayaran simulasi dan email, isi kredensial layanan terkait di backend sesuai bagian pembayaran dan email pada [README utama](../README.md).

## 3. Publikasikan frontend di Vercel

1. Impor repositori GitHub JinjaLaundry sebagai proyek Vercel. Pilih root repositori, branch produksi main, dan Node 24. Konfigurasi build berasal dari vercel.json.
2. Pada environment Production isi `JINJA_API_ORIGIN` dengan origin backend dan `JINJA_SITE_ORIGIN` dengan origin frontend utama, keduanya berformat https://hostname tanpa garis miring akhir. Jika memakai domain sendiri, pasang domain pada proyek Vercel dan jadikan sebagai domain utama. Arahkan alias ke domain utama.
3. Jika memakai Preview, isi `JINJA_API_ORIGIN` pada scope Preview dengan backend staging dan database staging. Gunakan domain preview tetap dan samakan PUBLIC_ORIGIN backend staging dengannya agar pengujian login berjalan konsisten.
4. Deploy, lalu periksa beranda, daftar toko, login pelanggan, dan respons /api melalui domain frontend. Periksa juga robots.txt dan sitemap.xml. Gunakan toko dan informasi layanan yang benar-benar tersedia untuk publikasi.

## 4. Daftarkan beranda di Google Search Console

1. Masuk ke [Google Search Console](https://search.google.com/search-console/) dengan akun pemilik. Untuk domain sendiri, pilih properti Domain dan pasang TXT dari Google di DNS. Untuk alamat proyek vercel.app, pilih URL prefix dan masukkan URL HTTPS produksi.
2. Untuk verifikasi HTML tag pada properti URL prefix, salin nilai content dari tag Google ke variabel Production `GOOGLE_SITE_VERIFICATION`, deploy ulang, lalu klik Verify. Pertahankan bukti verifikasi.
3. Kirim sitemap.xml melalui menu Sitemaps. Pada URL Inspection, periksa URL beranda, jalankan Test live URL, lalu Request indexing.
4. Pantau halaman terindeks, impresi, klik, dan posisi rata-rata di Performance untuk kueri “JINJA Laundry” dan “laundry web Surabaya”. Pendaftaran dan permintaan indeks tidak menjamin peringkat. Beranda menjadi URL publik utama. Saat menambah halaman toko untuk penelusuran, gunakan URL tersendiri dan isi spesifik seperti area, layanan, tarif, dan jam operasional yang terverifikasi.

Referensi: [Vercel Build Output API](https://vercel.com/docs/build-output-api/v3), [verifikasi kepemilikan Google](https://support.google.com/webmasters/answer/9008080), [panduan SEO Google](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
