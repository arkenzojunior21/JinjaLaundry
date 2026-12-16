# Presentasi JINJA Laundry

Gunakan satu laptop untuk seluruh alur. Server hanya menerima koneksi lokal. Data contoh memakai skema PostgreSQL baru untuk setiap sesi. Pembayaran berlangsung di simulator lokal tanpa kunci Midtrans dan tanpa perpindahan dana.

## Persiapan

1. Gunakan Node.js yang mendukung perintah proyek, dependensi dari `npm ci`, dan PostgreSQL aktif. Arahkan `DATABASE_URL` di `.env` ke basis data pengembangan yang mengizinkan pembuatan skema.
2. Dari akar proyek jalankan `npm run present`. Buka alamat yang tercetak di terminal, biasanya [127.0.0.2 port 4174](http://127.0.0.2:4174). Jika port terpakai, atur `$env:JINJA_PRESENT_PORT=4175` di PowerShell lalu jalankan kembali.
3. Gunakan jendela privat baru agar favorit dan draf peramban dari latihan sebelumnya tidak muncul. Peta dasar memerlukan internet. Tampilan daftar dapat digunakan tanpa peta.

## Alur presentasi

**Pelanggan** — Tampilkan delapan mitra dan pilih Cuci lipat di bagian Bandingkan biaya. Masukkan 3 kg dan pilih antar-jemput di Gubeng. Bening Laundry mengenakan Rp21.000 untuk cucian dan Rp12.000 untuk antar-jemput, sehingga total estimasi Rp33.000. Simpan toko sebagai favorit. Untuk alur singkat pilih Antar sendiri, lalu buka Bening Laundry dan periksa kembali jumlah 3 kg serta total Rp21.000.

Lanjutkan ke identitas. Pada halaman masuk, buka **Coba akun demo**, pilih `pelanggan`, lalu masuk dengan isian otomatis. Gunakan data kontak contoh dan lanjutkan hingga pembayaran. Pilih QRIS, klik **Bayar di perangkat ini**, lalu **Bayar (simulasi)**. Simulator lokal menyelesaikan transaksi setelah tombol itu ditekan. Buka Pesanan saya untuk melihat nota dan status. Alternatifnya gunakan GoPay. Pemindaian dari ponsel lain dan virtual account bank tidak tersedia dalam sesi ini.

**Mitra** — Keluar lalu pilih akun demo `mitra1` untuk Bening Laundry. Buka Pesanan, cari nomor pesanan tadi, lalu konfirmasi penerimaan. Buka Penerimaan kantong, isi jumlah, label dan kondisi, lalu simpan. Buka QR kantong untuk melihat label. Masukkan berat aktual yang sama untuk alur singkat. Untuk memperagakan perubahan harga, masukkan berat berbeda dan kembali sebagai pelanggan untuk meninjau selisih. Gunakan tindakan yang ditampilkan pada setiap status sampai cucian diserahkan.

**Kurir** — Untuk pesanan antar-jemput, buat akun lewat Kurir toko. Setelah pelanggan membayar, buka tugas penjemputan, pilih Tugaskan ke akun kurir dan masuk dengan akun tersebut di profil browser terpisah. Catat keberangkatan, kedatangan dan nama pemberi cucian saat diterima di toko. Tugaskan pengantaran pulang secara terpisah.

**Pelanggan setelah penyerahan** — Konfirmasikan penerimaan di Pesanan saya, atau buka bantuan di nota untuk membuat laporan. Komplain terbuka atau selisih yang belum diselesaikan menahan pencairan.

**Admin** — Keluar dan pilih `admin`. Tunjukkan Pesanan platform, Mitra laundry, dan Log aktivitas. Cocokkan nomor pesanan dengan transaksi pelanggan. Akun `pelanggan2` dan `mitra2` dapat digunakan untuk memeriksa bahwa akun lain tidak melihat pesanan tersebut.

## Menutup dan mengulang

Tekan **Ctrl+C** sekali dan tunggu pesan bahwa skema sementara sudah dihapus. Tutup seluruh jendela privat. Jalankan ulang untuk mengembalikan data awal. Jika proses dimatikan paksa, skema sesi itu bisa tertinggal. Sesi berikutnya tetap membuat skema baru. Jangan menghapus skema pengujian secara massal karena proses lain dapat menggunakannya.

## Pemeriksaan

- Jalankan `node --test frontend/tests/compare.test.mjs` untuk memeriksa perhitungan estimasi.
- Saat presentasi berjalan, gunakan terminal PowerShell lain untuk menjalankan uji profil di Chrome. Sesuaikan alamat jika port berubah.

```powershell
$env:JINJA_TEST_URL='http://127.0.0.2:4174'
node frontend/tests/shop-profile.mjs
```

- Jalankan `npm test` dan `npm run test:browser` untuk regresi API dan alur lintas peran dengan skema pengujian terpisah. Uji browser lengkap memakai simulator Playwright sendiri.
