# Email JINJA Laundry di Railway

Produksi mengirim kode verifikasi dan tautan pemulihan lewat [Gmail API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send). [Railway Trial memblokir SMTP](https://docs.railway.com/networking/outbound-networking). Lokal tetap memakai SMTP_URL dan MAIL_FROM milik Mailpit.

1. Di [Google Cloud](https://console.cloud.google.com/apis/library/gmail.googleapis.com), pilih proyek JINJA dan aktifkan Gmail API.
2. Di Google Auth Platform, isi Branding dan Audience. Untuk Gmail pribadi, pilih External. Saat Testing, tambahkan alamat pengirim sebagai pengguna uji. Token Gmail dalam mode ini biasanya kedaluwarsa setelah 7 hari. Untuk penggunaan berkelanjutan, ikuti persyaratan publikasi Google lalu buat token baru.
3. Di Data Access, pilih hanya https://www.googleapis.com/auth/gmail.send. Di Clients buat klien OAuth jenis Web application. Tambahkan https://developers.google.com/oauthplayground sebagai Authorized redirect URI.
4. Di [OAuth Playground Google](https://developers.google.com/oauthplayground/), buka pengaturan, pilih akses Offline dan Use your own OAuth credentials. Masukkan Client ID dan Client Secret milik proyek. Minta hanya cakupan gmail.send di atas, pilih Authorize APIs, lalu masuk sebagai pengirim. Pilih Exchange authorization code for tokens. Simpan refresh token secara privat.
5. Di Railway, buka layanan backend → Variables. Isi nilai berikut dengan data asli langsung di Railway. Jangan masukkan rahasia di GitHub, Vercel frontend, atau chat.

~~~dotenv
NODE_ENV=production
PUBLIC_ORIGIN=https://www.jinja-laundry-surabaya.my.id
MAIL_FROM=JINJA Laundry <alamat-pengirim@gmail.com>
GMAIL_CLIENT_ID=ID_KLIEN
GMAIL_CLIENT_SECRET=RAHASIA_KLIEN
GMAIL_REFRESH_TOKEN=TOKEN_PENYEGARAN
~~~

6. Gunakan alamat Gmail yang memberikan izin. Terapkan perubahan dan deploy. Setelah token diperoleh, hapus redirect URI Playground dari klien jika sudah tidak diperlukan.
7. Periksa /api/email-status tanpa login. enabled harus true dan mailpit false. Ini hanya memeriksa kelengkapan konfigurasi. Uji kiriman ke akun sendiri melalui verifikasi email, lalu coba lupa sandi dan pastikan tautan membuka domain www.
