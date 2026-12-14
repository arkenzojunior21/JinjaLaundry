# Pelaksanaan MVP lokal

| Task | Hasil yang diperiksa | Bukti penerimaan |
| --- | --- | --- |
| T01 | Akun demo, sesi, penyimpanan toko dan pesanan | Delapan mitra, dua pelanggan uji, satu admin |
| T02 | Direktori Surabaya, peta dan pencarian | U01, U03, U07 |
| T03 | Profil, foto dan katalog milik mitra | U02, U05 |
| T04 | Ringkasan pesanan, konfirmasi pelanggan dan pemrosesan mitra | U04–U06 |
| T05 | Pengawasan admin dan penonaktifan toko | U08 |
| T06 | Pemeriksaan build, API, alur browser serta penggunaan lokal | Catat hasil pemeriksaan sebelum serah terima |

Demo memakai akun lokal dan satu toko per pesanan. Pelanggan bisa mengantar sendiri atau meminta penjemputan di area layanan mitra. Pelanggan menyetujui perubahan total setelah penimbangan.

## Hasil pelaksanaan

Build TypeScript/Vite dan pengujian API lulus. API dan Playwright memakai skema PostgreSQL terpisah. Pengujian mencakup isolasi pengguna, harga pesanan, persetujuan hasil timbang, penolakan, laporan penjualan, dan pembacaan data sesudah restart. Integrasi Midtrans diuji dengan respons gateway simulasi.

### Alur presentasi lokal

1. Masuk sebagai `pelanggan`. Pilih Bening Laundry di Gubeng, lalu pesan layanan Cuci lipat 2 kg dengan jemput dan antar. Dengan tarif awal, estimasi Rp26.000 mencakup ongkir Rp12.000.
2. Buka menu Penjemputan sebagai `mitra1`, isi nama kurir, dan konfirmasi jadwal. Kembali ke nota pelanggan, pilih BNI dan simulasikan pembayaran.
3. Sebagai mitra, verifikasi dana masuk, catat penjemputan dan penerimaan cucian, lalu masukkan berat aktual 3 kg. Pelanggan akan melihat total Rp33.000 dan bisa menyetujui selisih Rp7.000.
4. Catat penyelesaian selisih, proses cucian, jadwalkan pengantaran, dan catat serah terima. Periksa nota pelanggan dan riwayat mitra. Masuk sebagai `admin` untuk melihat aktivitas serta laporan penjualan lintas toko.

Form masuk menyediakan pemilih akun demo. Pengujian Chrome juga memeriksa pemindaian QR simulasi dari sesi browser kedua, penggantian foto toko, dan akses admin. Pengujian perangkat fisik, hosting publik, dan transaksi merchant nyata memerlukan verifikasi tersendiri.

## Revisi ERD skema versi 6

- [x] Tambahkan atribut `primary_email` pada entitas `accounts`.
- [x] Tambahkan entitas `account_profiles` dengan atribut `account_id` (kunci primer), `phone`, dan `photo`.
- [x] Hubungkan `account_profiles.account_id` ke `accounts.id`. Setiap profil wajib memiliki satu akun dan setiap akun dapat memiliki nol atau satu profil.
