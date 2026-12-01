# PRD MVP JINJA LAUNDRY

**Status:** Draf untuk persetujuan pemilik produk · **Versi:** 0.1 · **Tanggal:** 1 Desember 2026

## Tujuan produk

Pelanggan di Surabaya dapat menemukan toko laundry di dekatnya, membandingkan penawaran yang satuannya jelas, dan memesan dari mitra yang dipilih. Mitra dapat menjaga informasi tokonya tetap akurat dan mengelola pesanan yang masuk. Super Admin dapat mengelola mitra dan menelusuri pesanan lintas toko.

MVP berhasil dalam uji demo apabila pelanggan dapat menjelaskan **toko yang dipilih, layanan, dan dasar harganya**, lalu menemukan kembali pesanan yang sama setelah mitra memperbarui statusnya. Target ini merupakan kriteria uji produk. Target konversi dan volume transaksi menunggu data penggunaan.

## Kebutuhan yang sudah ditetapkan

- **Identitas.** JINJA LAUNDRY adalah nama marketplace. Setiap toko tampil memakai nama dan foto sendiri. Seluruh antarmuka menggunakan bahasa Indonesia.
- **Wilayah awal.** Demo menggunakan delapan akun Mitra Laundry yang mewakili delapan toko berbeda di Surabaya. Setiap toko memerlukan nama, area, koordinat, foto, dan sedikitnya satu penawaran agar alur pencarian bisa diuji. Nama serta lokasi contoh perlu ditandai sebagai data demo.
- **Penemuan toko.** Pelanggan dapat menemukan toko pada peta dan membuka detailnya. Foto yang diganti oleh mitra harus tampil pada sisi pelanggan.
- **Tiga peran.** Pelanggan mencari dan memesan, Mitra Laundry mengelola toko sendiri, dan Super Admin mengelola platform serta seluruh mitra.
- **Pengalaman mitra.** Tampilan nyaman digunakan melalui ponsel, dengan bahasa yang akrab dan gaya visual hangat seperti referensi Chingu.

## Ruang lingkup fungsional yang diusulkan

| Peran | Kebutuhan MVP | Hasil yang terlihat oleh pengguna |
| --- | --- | --- |
| Pelanggan | Cari berdasarkan area atau gunakan lokasi perangkat secara opsional. Pilih toko melalui daftar atau pin. | Peta dibuka pada Surabaya. Pin dan daftar memakai hasil filter yang sama. Jika izin lokasi ditolak, pencarian area tetap tersedia. |
| Pelanggan | Bandingkan nama toko, lokasi, layanan, satuan harga, dan estimasi pengerjaan. | Harga ditampilkan bersama satuannya, misalnya Rp6.000/kg atau Rp12.000/pcs. Layanan yang sedang tidak tersedia tidak dapat ditambahkan ke pesanan. |
| Pelanggan | Pilih layanan, isi jumlah, periksa ringkasan, lalu konfirmasi pesanan. | Ringkasan memuat toko, layanan, jumlah, dasar harga, dan total atau estimasi. Pelanggan memperoleh nomor pesanan dan dapat melihat status pesanannya sendiri. |
| Mitra Laundry | Kelola profil toko dan ganti foto sampul dengan pratinjau sebelum menyimpan. | Foto yang berhasil disimpan tampil di daftar, kartu pin, dan detail toko. Jika unggahan gagal, mitra menerima pesan dan foto sebelumnya tetap tampil. |
| Mitra Laundry | Atur layanan, harga, satuan, estimasi pengerjaan, dan ketersediaan. | Pelanggan melihat penawaran milik toko tersebut. Perubahan harga berlaku untuk pemesanan berikutnya. |
| Mitra Laundry | Lihat pesanan masuk, terima atau tolak dengan alasan, dan perbarui progres. | Kartu pesanan menampilkan nomor, layanan, dan tindakan berikutnya. Status terbaru dapat dilihat pelanggan. |
| Super Admin | Lihat daftar mitra, kelola status aktif toko, dan telusuri pesanan berdasarkan toko atau nomor. | Admin dapat memeriksa hubungan antara pesanan dan toko. Jika toko dinonaktifkan, pesanan lama tetap dapat ditelusuri dan pesanan baru untuk toko tersebut terhenti. |

## Alur pesanan dan kepemilikan data

**Alur yang diusulkan:** pelanggan memilih toko → memilih layanan → memeriksa ringkasan → mengonfirmasi → mitra menerima atau menolak → pelanggan mengikuti progres.

| Keputusan untuk disetujui | Usulan awal | Dampak bagi pengguna |
| --- | --- | --- |
| Isi satu pesanan | Satu pesanan dimiliki satu toko. Beberapa layanan milik toko tersebut boleh digabung. | Saat berpindah toko dengan keranjang terisi, pelanggan diminta memilih apakah tetap melanjutkan pesanan lama atau memulai pesanan baru. |
| Harga dan berat | Simpan nama layanan, satuan, dan tarif saat konfirmasi. Tampilkan total kiloan sebagai estimasi sampai mitra memasukkan berat aktual. | Jika total akhir berbeda, tampilkan berat, tarif, dan selisih kepada pelanggan. Usulan MVP meminta persetujuan pelanggan sebelum cucian diproses dengan total baru. |
| Status pesanan | Pelanggan membuat pesanan berstatus **Menunggu konfirmasi**. Mitra pemiliknya dapat mengubahnya menjadi **Diterima** atau **Ditolak**. Pesanan yang diterima berlanjut ke **Diproses** lalu **Selesai**. | Pelanggan bisa membedakan pesanan yang baru dikirim, diterima toko, dan selesai. Alasan penolakan terlihat pada detail pesanan. |
| Hak akses | Setiap perubahan diperiksa terhadap identitas pengguna dan toko atau pesanan yang dimaksud. Super Admin memiliki akses pengawasan lintas toko. | Mitra lain tidak bisa membaca pesanan atau mengganti foto melalui tautan langsung. Pelanggan hanya dapat mengakses pesanan sendiri. |

## Acuan pengalaman pengguna

Pada layar pelanggan, urutan informasi dimulai dari **toko → layanan → harga dan satuan → pesan**. Pada ponsel, usulannya adalah pilihan **Daftar / Peta** yang mempertahankan filter. Jika peta gagal dimuat, daftar toko dan pencarian area tetap bisa digunakan.

Pada beranda mitra, prioritaskan pesanan yang perlu ditangani. Gunakan kartu dengan tindakan seperti **Terima pesanan** atau **Tandai selesai**. Judul membulat, aksen teal–aqua, dan tombol utama kuning mengikuti arah visual REA. Riwayat dapat memakai daftar yang lebih padat. Gunakan bukti lima ukuran layar untuk memeriksa keterbacaan nama toko, harga, dan tombol. [Referensi responsif](../rea-reference/chingu-laundry/RESPONSIVE_SPECIFICATION.md)

Pola kiloan/satuan, validasi keranjang kosong, dan pratinjau pesanan memiliki bukti pada situs referensi. Akun mitra, katalog per toko, dan aturan kepemilikan pesanan berasal dari kebutuhan marketplace JINJA LAUNDRY. Handoff WhatsApp pada referensi hanya teramati sampai tombol pengiriman. [Peta reservasi REA](../rea-reference/chingu-laundry/interaction-maps/reservation.md)

## Kriteria penerimaan MVP

| ID | Skenario uji | Lulus apabila |
| --- | --- | --- |
| U01 | Delapan toko demo aktif, lokasi perangkat ditolak | Pelanggan tetap bisa menemukan kedelapan toko lewat peta awal Surabaya dan daftar. Memilih pin membuka toko yang benar. |
| U02 | Mitra A mengganti foto, lalu pelanggan membuka kembali toko A | Foto baru konsisten di daftar, kartu pin, dan detail. Tujuh toko lain tetap menampilkan foto masing-masing. Unggahan gagal tidak menimpa foto aktif. |
| U03 | Pelanggan membandingkan dua toko yang menawarkan layanan sejenis | Nama toko dan satuan tarif terbaca sebelum pemesanan. Memilih toko B membawa pelanggan ke katalog serta harga toko B. |
| U04 | Pelanggan mengonfirmasi pesanan di toko B | Pelanggan, mitra B, dan Super Admin melihat nomor pesanan yang sama. Mitra A serta pelanggan lain tidak dapat membuka pesanan itu, termasuk melalui tautan langsung. |
| U05 | Mitra mengubah tarif setelah suatu pesanan dikonfirmasi | Detail pesanan lama mempertahankan tarif saat konfirmasi. Pesanan baru memakai tarif terbaru. Jika berat aktual berbeda, pelanggan bisa melihat perhitungannya. |
| U06 | Mitra menerima atau menolak pesanan | Pelanggan melihat status terbaru saat membuka detail. Pesanan yang ditolak menampilkan alasannya dan tidak dapat dilanjutkan ke Diproses. |
| U07 | Pencarian area tidak menemukan toko atau peta gagal dimuat | Pelanggan melihat pesan yang menjelaskan hasilnya serta bisa mengganti area atau memakai daftar. |
| U08 | Super Admin menonaktifkan satu toko demo | Toko tersebut tidak menerima pesanan baru. Pesanan sebelumnya masih dapat ditemukan oleh pihak yang berhak. |

**Prioritas validasi pertama:** U01 dan U02. Keduanya membuktikan bahwa akun mitra, identitas toko, foto, dan pin peta merujuk pada toko yang sama. U03–U06 kemudian membuktikan alur transaksi lintas peran.

## Keputusan terbuka sebelum implementasi

1. **Serah terima cucian.** Tentukan apakah demo memakai pelanggan datang ke toko, antar-jemput mitra, atau keduanya. Jawabannya menentukan kapan alamat, jadwal, dan ongkir perlu diminta.
2. **Perubahan total.** Setujui mekanisme persetujuan atas berat aktual dan tentukan langkah jika pelanggan menolak selisih harga.
3. **Identitas pelanggan.** Pilih cara pelanggan masuk atau memverifikasi identitas untuk melihat pesanan. Metode ini harus mendukung pembatasan akses pada U04.
4. **Transaksi keuangan.** Pembayaran daring, komisi, dan pencairan dana diusulkan untuk fase sesudah demo alur pemesanan. Pesanan selesai dan pembayaran lunas memiliki arti berbeda.

Persetujuan PRD menetapkan ruang lingkup dan aturan produk. Keputusan teknologi serta penyedia peta dapat dicatat terpisah. [Dokumentasi proyek](../README.md)
