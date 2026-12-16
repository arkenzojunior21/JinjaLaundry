# JINJA LAUNDRY

Untuk demonstrasi lokal, jalankan `npm run present` dengan PostgreSQL pengembangan. Baca [panduan presentasi](docs/PRESENTASI.md) dan [alur transaksi, aturan bisnis dan diagram](docs/OPERASI.md). Mode ini memakai skema sementara dan simulator lokal QRIS/GoPay. Untuk menguji Midtrans Sandbox secara terpisah, gunakan server pengembangan dengan MIDTRANS_MODE=sandbox dan kredensial sandbox yang tersimpan di lingkungan lokal.

JINJA LAUNDRY adalah marketplace yang mempertemukan pelanggan dengan toko laundry di Surabaya. **JINJA LAUNDRY** adalah nama platform. Setiap mitra tampil dengan nama, foto, layanan, dan harga tokonya sendiri. Antarmuka menggunakan bahasa Indonesia.

## Ruang lingkup awal

| Peran | Kebutuhan |
| --- | --- |
| Pelanggan | Menemukan toko melalui peta Surabaya, membandingkan layanan dan harga, memilih toko, serta melakukan pemesanan. |
| Mitra Laundry | Mengelola profil, foto sampul, layanan, harga, dan pesanan milik tokonya sendiri. Foto yang disimpan ditampilkan kepada pelanggan. |
| Super Admin | Mengelola mitra dan mengawasi aktivitas platform lintas toko. |

Rencana demo mencakup **delapan akun mitra untuk delapan toko di Surabaya**. Nama, koordinat, dan data masuk akun akan ditentukan saat menyiapkan data demo.

## Arah desain

Pelanggan membandingkan toko, memilih layanan kiloan atau satuan, lalu meninjau keranjang sebelum mengirim pesanan.

Tampilan mitra mengutamakan kenyamanan di ponsel. Arah visual yang diusulkan menggunakan teal dan aqua, aksen kuning, judul membulat, serta ruang yang cukup antarkontrol. Kartu pesanan dengan tindakan utama yang jelas menjadi pilihan awal untuk beranda mitra. Daftar atau tabel dapat dipakai untuk menelusuri riwayat.

## Skenario pertama yang diusulkan

1. Mitra masuk dan mengganti foto sampul tokonya.
2. Pelanggan membuka peta Surabaya dan memilih pin toko tersebut.
3. Kartu pada peta dan halaman detail menampilkan nama toko serta foto terbaru.
4. Pelanggan membuka pin toko lain untuk memastikan foto dan identitasnya tetap sesuai dengan mitra pemiliknya.

## Menjalankan proyek

Kode tampilan ada di `frontend/` (React, TypeScript, Vite). Server Fastify, aturan pesanan, skema PostgreSQL, migrasi, dan pengujian API ada di `backend/`. Jalankan perintah dari root dengan Node.js 26 dan PostgreSQL 18.

1. Siapkan database PostgreSQL khusus aplikasi dan simpan `DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/jinja` serta `JINJA_DEMO=0` di file lokal `.env`.
2. Jalankan `npm ci`. Jika perlu memindahkan data lama, jalankan `npm run db:import -- .local/jinja.sqlite` sekali pada database kosong. Untuk aplikasi baru, skema disiapkan saat server dimulai.
3. Jalankan `npm run dev`. Buka URL yang dicetak Vite. Vite meneruskan permintaan `/api` ke Fastify pada port 3001. Gunakan `API_PORT` untuk mengganti port.
4. Untuk menjalankan server sendiri gunakan `npm run start:backend`. Untuk menjalankan tampilan sendiri gunakan `npm run dev:frontend`.

Pada mesin Windows proyek ini, jika cluster lokal berhenti, jalankan `pg_ctl -D .local/postgres -l .local/postgres.log -o "-p 55438 -h 127.0.0.1" -w start` sebelum menjalankan aplikasi.

### Pemeriksaan dan operasi

Untuk penggunaan operasional, pilih database khusus aplikasi, jalankan dengan `JINJA_DEMO=0`, dan buat admin pertama melalui `npm run admin:create`. Pelanggan dan mitra mendaftar melalui formulir masing-masing. Saat publikasi gunakan `NODE_ENV=production` dan `PUBLIC_ORIGIN` berupa origin HTTPS persis seperti yang dibuka pengguna, tanpa garis miring di akhir.

Akun baru memakai kata sandi minimal 8 karakter. Pengguna dapat menggantinya melalui tautan **Ganti kata sandi** di footer. Jika pengguna lupa, operator yang sudah memverifikasi kepemilikan akun dapat menjalankan `npm run account:recovery -- NAMA_PENGGUNA` pada database tujuan dan menyampaikan kode langsung kepada pemilik. Kode berlaku 15 menit, sekali pakai, dan kode baru menggantikan kode sebelumnya. Pengguna memasukkannya melalui **Lupa kata sandi?**. Perubahan dan pemulihan mencabut seluruh sesi akun.

Batas percobaan login dan registrasi disimpan di PostgreSQL. Di belakang reverse proxy, atur `TRUSTED_PROXY_CIDRS` hanya ke IP atau CIDR proxy tepercaya yang mengelola header penerusan. Tanpa konfigurasi ini, pembatasan per IP menggunakan alamat koneksi langsung. Konfirmasi kata sandi mitra diperlukan untuk menyimpan rekening atau QRIS toko.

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

### Pembayaran simulasi di HP

Atur `MIDTRANS_MODE=sandbox` dan `MIDTRANS_SERVER_KEY` di environment backend. Gunakan Server Key Sandbox dengan izin Core API Write. Di staging, isi `PUBLIC_ORIGIN` dengan origin HTTPS frontend dan arahkan Payment Notification URL ke `/api/midtrans/notification` pada domain tersebut. Untuk pengembangan, buka frontend dari alamat IP LAN komputer pada Wi-Fi yang sama dengan HP.

Checkout juga menyediakan GoPay langsung di tab yang sama, VA BNI, BCA dan BRI, serta Mandiri Bill. Untuk VA BCA, total minimal Rp10.000. Pilih bank untuk memperoleh nomor pembayaran, lalu buka simulator bank di tab baru. Untuk Mandiri, masukkan kode perusahaan dan nomor pembayaran. Nota memeriksa status pembayaran melalui Midtrans Sandbox.

Pilih pembayaran QR di nota dan pindai dengan kamera HP. Tautan membuka halaman JINJA untuk satu pesanan. Tekan **Bayar (simulasi)**, lalu konfirmasikan di simulator GoPay Midtrans. Setelah backend mencocokkan status settlement, referensi, mata uang dan nominal, HP menampilkan nota **Lunas (simulasi)**. Jika browser membuka simulator dalam tab yang sama, gunakan **Go to Callback URL** setelah muncul **PAID**. Penagihan baru hanya melalui Sandbox. Simpan kunci di luar Git.


### Akun dan ulasan presentasi

Di database khusus demo, jalankan `npm run demo:orders -- --reviews-only` dengan `JINJA_DEMO=1`. Perintah ini menyiapkan 9 akun pelanggan dan 12 riwayat pembelian simulasi di 8 toko. Menjalankannya kembali mempertahankan pesanan dan ulasan yang sudah ada.

Nama pengguna demo adalah `alvino`, `risky`, `amir`, `neil`, `satya`, `bangil`, `delon`, `firman`, dan `daksa`. Pilih nama di **Masuk → Coba akun demo**, lalu buka **Pesanan saya** untuk melihat pembelian dan ulasannya. Alvino dan Risky pernah memesan di dua toko, Neil memakai dua layanan di toko yang sama, dan Daksa memakai jemput-antar. Beranda menampilkan tiga ulasan terbaru, sedangkan halaman toko memuat ulasan toko itu. Mode operasional hanya menampilkan ulasan operasional.

### Login email dan Mailpit lokal

Di Windows x64, jalankan `npm run mailpit` sebelum `npm run dev`. Mailpit menyimpan pesan di `.local/mailpit` dan hanya mendengarkan koneksi loopback. Pada sistem lain, jalankan Mailpit dengan port host `127.0.0.1:1025` untuk SMTP dan `127.0.0.1:8025` untuk kotak masuk. Tambahkan konfigurasi lokal berikut ke `.env`.

```dotenv
SMTP_URL=smtp://127.0.0.1:1025
MAIL_FROM="JINJA Laundry <noreply@jinja.test>"
MAIL_WEB_ORIGIN=http://127.0.0.1:5173
```

Daftar dengan alamat seperti `pelanggan@example.test`, buka Mailpit dari Pengaturan akun, lalu masukkan kode verifikasi. Akun lama dapat menambahkan email dari halaman yang sama. Setelah terverifikasi, gunakan username atau email dengan kata sandi yang sama. Di halaman Lupa kata sandi, masukkan email lalu buka tautan dari kotak masuk. Tautan berlaku 15 menit dan hanya dapat dipakai satu kali. Untuk hosting publik, gunakan SMTP operasional dan `PUBLIC_ORIGIN` HTTPS. Login admin memakai kolom yang sama dengan pengguna lain.
