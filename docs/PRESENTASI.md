# Presentasi dengan aplikasi utama

Jalankan `npm run dev` dan buka alamat Vite yang tercetak di terminal. Jika aplikasi sudah berjalan, buka alamat yang sama. Perintah lama `npm run present` meneruskan ke `npm run dev`.

Akun, toko, harga, stok, pesanan, dan riwayat berasal dari PostgreSQL yang ditunjuk oleh `DATABASE_URL` di `.env`. Setiap perubahan selama presentasi tersimpan di database tersebut, termasuk setelah server ditutup dan dijalankan kembali.

1. Masuk sebagai pelanggan, pilih toko aktif dan periksa estimasi harga.
2. Gunakan Midtrans Sandbox yang dikonfigurasi pada aplikasi utama untuk memperagakan pembayaran.
3. Masuk sebagai mitra toko yang dipilih untuk menerima cucian dan mencatat hasil timbang. Untuk antar-jemput, konfirmasikan jadwal dan tugaskan kurir.
4. Buka kembali pesanan sebagai pelanggan untuk melihat status dan nota. Admin dapat mencocokkan nomor pesanan di laporan.

Lihat [alur operasional](OPERASI.md) untuk rincian serah terima, komplain, dan pencairan.
