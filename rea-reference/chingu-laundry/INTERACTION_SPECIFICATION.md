# Spesifikasi interaksi

| Awal | Aksi | Perilaku yang diharapkan | Hasil teramati |
| --- | --- | --- | --- |
| Beranda | Klik Layanan, Harga, Outlet | Pindah ke bagian sesuai tautan | Ketiga hash cocok pada REA |
| #outlet | Klik Reservasi | Pindah ke #pesan | Langkah REA selesai dan hash yang terekam tetap #outlet pada rangkaian itu |
| Harga Bandung/Daily Kiloan/Reguler | Bekasi | Harga kota berubah | Cuci Kering Lipat Rp5.000 → Rp6.000/kg |
| Harga Bandung/Premium | Quick | Menampilkan harga Quick atau status tidak tersedia | Baris sampel berubah menjadi Tidak tersedia |
| Keranjang kosong | Lanjut | Validasi paket | Pesan meminta memilih dan memasukkan layanan |
| Editor Kiloan | Paket Reguler, 5 kg, 2 kantong, lalu tambah | Keranjang berisi layanan | 1 layanan · 2 kantong |
| Identitas kosong | Lanjut | Menandai data kurang | Muncul pesan Lengkapi isian yang ditandai |
| Identitas terisi data sintetis | Lanjut | Pratinjau pesanan | Tiga langkah selesai sampai CTA Kirim lewat WhatsApp |
| Pratinjau | Buka Syarat & Ketentuan | Menampilkan modal | Dialog dengan isi, tombol ×, dan Saya mengerti tampil |
| Outlet default | Bekasi | Menyaring area | 2 dari 2 outlet Bekasi |
| Outlet Bekasi | Masukkan teks tanpa kecocokan | State kosong | 0 outlet dan pesan bahwa outlet cocok tidak ditemukan |
| Menu 390 px tertutup | Buka lalu pilih Layanan | Menu terbuka dan berpindah ke bagian | aria-expanded true, hash menjadi #layanan; flag tetap true saat sampel berikutnya |

Harga, formulir, dan filter utama dikonfirmasi melalui dispatch lokal di browser. Input pencarian juga diuji melalui input browser. Tidak ada state loading yang tercatat pada snapshot setelah jeda 330 ms. [Bukti klik pointer](evidence/interactions.json) · [Bukti state DOM](evidence/interactions-dom.json)

