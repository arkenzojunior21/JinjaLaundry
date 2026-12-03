# JINJA LAUNDRY

JINJA LAUNDRY adalah marketplace yang mempertemukan pelanggan dengan toko laundry di Surabaya. **JINJA LAUNDRY** adalah nama platform. Setiap mitra tampil dengan nama, foto, layanan, dan harga tokonya sendiri. Antarmuka menggunakan bahasa Indonesia.

## Ruang lingkup awal

| Peran | Kebutuhan |
| --- | --- |
| Pelanggan | Menemukan toko melalui peta Surabaya, membandingkan layanan dan harga, memilih toko, serta melakukan pemesanan. |
| Mitra Laundry | Mengelola profil, foto sampul, layanan, harga, dan pesanan milik tokonya sendiri. Foto yang disimpan ditampilkan kepada pelanggan. |
| Super Admin | Mengelola mitra dan mengawasi aktivitas platform lintas toko. |

Rencana demo mencakup **delapan akun mitra untuk delapan toko di Surabaya**. Nama, koordinat, dan data masuk akun akan ditentukan saat menyiapkan data demo.

## Arah desain

Gunakan hasil investigasi REA Chingu Laundry sebagai referensi untuk katalog layanan, pilihan kiloan atau satuan, keranjang, serta pratinjau pesanan. Untuk marketplace, alur pelanggan dimulai dari mencari dan membandingkan toko.

Tampilan mitra mengutamakan kenyamanan di ponsel. Arah visual yang diusulkan menggunakan teal dan aqua, aksen kuning, judul membulat, serta ruang yang cukup antarkontrol. Kartu pesanan dengan tindakan utama yang jelas menjadi pilihan awal untuk beranda mitra. Daftar atau tabel dapat dipakai untuk menelusuri riwayat.

## Skenario pertama yang diusulkan

1. Mitra masuk dan mengganti foto sampul tokonya.
2. Pelanggan membuka peta Surabaya dan memilih pin toko tersebut.
3. Kartu pada peta dan halaman detail menampilkan nama toko serta foto terbaru.
4. Pelanggan membuka pin toko lain untuk memastikan foto dan identitasnya tetap sesuai dengan mitra pemiliknya.

## Menjalankan proyek

Kode tampilan ada di `frontend/` (React, TypeScript, Vite). Server Fastify, aturan pesanan, skema PostgreSQL, migrasi, dan pengujian API ada di `backend/`. Jalankan perintah dari root dengan Node.js 26 dan PostgreSQL 18.

1. Siapkan database PostgreSQL kosong dan simpan `DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/jinja` di file lokal `.env`. Untuk demo lokal tambahkan `JINJA_DEMO=1`.
2. Jalankan `npm ci`. Untuk memindahkan data lama, jalankan `npm run db:import -- .local/jinja.sqlite` sekali pada database kosong. Untuk demo baru, jalankan `npm run demo:orders`.
3. Jalankan `npm run dev`. Buka URL yang dicetak Vite. Vite meneruskan permintaan `/api` ke Fastify pada port 3001. Gunakan `API_PORT` untuk mengganti port.
4. Untuk menjalankan server sendiri gunakan `npm run start:backend`. Untuk menjalankan tampilan sendiri gunakan `npm run dev:frontend`.

Pada mesin Windows proyek ini, jika cluster lokal berhenti, jalankan `pg_ctl -D .local/postgres -l .local/postgres.log -o "-p 55438 -h 127.0.0.1" -w start` sebelum menjalankan aplikasi.

### Pemeriksaan dan operasi

- `npm test` menguji API melalui HTTP. `npm run test:browser` menguji alur pelanggan, mitra, dan admin dengan Chrome terpasang. Keduanya membuat skema PostgreSQL temporer pada database pengujian dan memerlukan izin CREATE SCHEMA.
- `npm run build` memeriksa TypeScript dan menghasilkan aset di `frontend/dist/`.
- Untuk staging/produksi, gunakan database terpisah, set `NODE_ENV=production`, hilangkan `JINJA_DEMO`, sajikan aset melalui HTTPS dan teruskan `/api/` ke Fastify dengan hostname publik dipertahankan. `GET /health` memeriksa koneksi database. Log Fastify ditulis ke stdout.
- Buat admin awal dengan `npm run admin:create` menggunakan variabel lingkungan `ADMIN_USERNAME` dan `ADMIN_PASSWORD` yang disediakan operator. Simpan kredensial di luar Git.
- Cadangkan database dengan `npm run db:backup`. Salin file dump ke penyimpanan terpisah dan jadwalkan perintah ini melalui scheduler hosting. Uji pemulihan dengan `pg_restore --no-owner --exit-on-error --single-transaction -d NAMA_DATABASE_KOSONG FILE_DUMP` memakai kredensial PostgreSQL tujuan.

### Staging publik dengan Render dan Neon

1. Buat project PostgreSQL terpisah pada paket Neon Free. Salin connection string dengan TLS dari dashboard Neon.
2. Di Render pilih **New → Blueprint**, hubungkan repositori JinjaLaundry, lalu pilih cabang `main`. Blueprint `render.yaml` menyiapkan satu web service Free. Masukkan connection string Neon sebagai secret `DATABASE_URL` di Render.
3. Setelah deploy, buka URL HTTPS layanan. Periksa `/health` dan pastikan `/api/me` menampilkan `demo: false`. Frontend hasil build, API, dan sesi menggunakan domain yang sama.
4. Daftarkan pelanggan dan mitra khusus staging. Untuk pengujian pembayaran, gunakan data sintetis. Untuk membuat admin, jalankan skrip `backend/create-admin.mjs` sekali dengan environment database staging dan kredensial admin yang dipilih operator.

## Dokumentasi proyek

- [Task dan hasil verifikasi MVP](docs/TASK_MVP.md)

- [PRD MVP JINJA LAUNDRY — draf untuk persetujuan](docs/PRD_MVP.md)
- [Indeks investigasi REA Chingu Laundry](rea-reference/chingu-laundry/README.md)
- [Rekomendasi teknologi](architecture-planning/TECH_STACK_RECOMMENDATION.md)
- [Rancangan arsitektur](architecture-planning/SYSTEM_ARCHITECTURE.md)
- [Strategi deployment](architecture-planning/DEPLOYMENT_STRATEGY.md)
- [Roadmap awal rekonstruksi](architecture-planning/IMPLEMENTATION_ROADMAP.md)

### QRIS dengan merchant pusat JINJA

Simpan `MIDTRANS_SERVER_KEY` merchant di environment privat backend. Gunakan `MIDTRANS_MODE=sandbox` untuk pengujian dan arahkan **Payment Notification URL** di dashboard Midtrans ke `https://DOMAIN-JINJA/api/midtrans/notification`. Untuk transaksi nyata gunakan kredensial merchant produksi, `MIDTRANS_MODE=production`, dan `JINJA_DEMO=0`.

Pelanggan membuka nota melalui Pesanan saya atau tautan nota setelah masuk. Halaman memeriksa status ketika dibuka kembali dan setiap lima detik selama pembayaran berlangsung. Pindai QR pembayaran atau pilih gambar QR dari galeri aplikasi pembayaran yang mendukungnya. Webhook mengonfirmasi pembayaran saat halaman ditutup. Uji sandbox dengan satu pesanan, cocokkan nominal dan referensi di dashboard merchant, lalu buka nota pada perangkat kedua.

Dana QRIS diterima merchant JINJA. Setelah serah terima cucian dan penyelesaian selisih timbang, admin mencatat nominal serta referensi transfer yang telah dilakukan ke mitra. Pencatatan ini tidak mengirim uang. Rekening toko dan QRIS statis menggunakan verifikasi mitra.

## Dua versi frontend

- `frontend/` berisi UI utama yang digunakan staging dan produksi.
- `frontend-alternatif/` adalah tempat eksperimen UI/UX. Komponen, CSS, gambar, tes browser, dan hasil build berada di foldernya sendiri. Versi awalnya menyalin UI utama agar perbandingan dimulai dari kondisi yang sama.

Jalankan `npm run dev` dari root untuk membuka UI utama dan backend. Di terminal kedua, jalankan `npm run dev:alternatif` untuk membuka UI alternatif di http://127.0.0.1:5174. Jika hanya membutuhkan UI alternatif, jalankan `npm run start:backend` di terminal pertama. Kedua UI memakai API dan database yang sama, sehingga pesanan yang dibuat di salah satunya juga muncul di versi lain.

Gunakan `npm run build:alternatif` dan `npm run test:browser:alternatif` untuk memeriksa versi eksperimen. Perintah `npm run build` tetap membangun versi utama.
