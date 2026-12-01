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

## Keputusan yang masih terbuka

Stack aplikasi, penyedia peta, database, dan hosting masih berupa pilihan teknis. Aturan berat aktual, pembayaran, komisi, dan antar-jemput memerlukan keputusan produk sebelum diimplementasikan.

## Dokumentasi proyek

- [PRD MVP JINJA LAUNDRY — draf untuk persetujuan](docs/PRD_MVP.md)
- [Indeks investigasi REA Chingu Laundry](rea-reference/chingu-laundry/README.md)
- [Rekomendasi teknologi](architecture-planning/TECH_STACK_RECOMMENDATION.md)
- [Rancangan arsitektur](architecture-planning/SYSTEM_ARCHITECTURE.md)
- [Strategi deployment](architecture-planning/DEPLOYMENT_STRATEGY.md)
- [Roadmap awal rekonstruksi](architecture-planning/IMPLEMENTATION_ROADMAP.md)
