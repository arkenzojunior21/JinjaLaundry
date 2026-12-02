# Pelaksanaan MVP lokal

| Task | Hasil yang diperiksa | Bukti penerimaan |
| --- | --- | --- |
| T01 | Akun demo, sesi, penyimpanan toko dan pesanan | Delapan mitra, dua pelanggan uji, satu admin |
| T02 | Direktori Surabaya, peta dan pencarian | U01, U03, U07 |
| T03 | Profil, foto dan katalog milik mitra | U02, U05 |
| T04 | Ringkasan pesanan, konfirmasi pelanggan dan pemrosesan mitra | U04–U06 |
| T05 | Pengawasan admin dan penonaktifan toko | U08 |
| T06 | Pemeriksaan build, API, alur browser serta penggunaan lokal | Catat hasil pemeriksaan sebelum serah terima |

Asumsi demo adalah serah terima di toko, akun lokal, satu toko per pesanan, dan persetujuan pelanggan atas perubahan total. Pembayaran daring, komisi serta antar-jemput berada di luar iterasi ini.

## Hasil pelaksanaan

T01–T06 diimplementasikan pada demo localhost. Build TypeScript/Vite lulus. Pengujian API dengan SQLite temporer lulus untuk isolasi pengguna, penggantian foto, harga pesanan, penimbangan, persetujuan, penolakan, penonaktifan toko dan pembacaan data sesudah restart. Skenario Playwright pada Chrome dengan viewport 390 × 844 lulus untuk daftar delapan toko, hasil kosong, delapan pin, checkout, riwayat pelanggan, unggah foto mitra, tampilan foto di kartu peta/detail, dan akses admin. Perangkat fisik dan hosting produksi belum diuji.
