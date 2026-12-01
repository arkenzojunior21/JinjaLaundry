# Inventaris komponen

| Komponen | Bentuk, ukuran, dan posisi | Perilaku atau cakupan |
| --- | --- | --- |
| Navbar | Strip atas putih 59 px desktop, navigasi 526 × 38 px | Anchor serta tiga rute mandiri. Menu sempit memakai aria-expanded |
| Hero | Teal, H1 putih 72 px desktop, CTA kuning 226 × 62 px | CTA reservasi dan outlet. Status lokasi tampil di konten hero |
| Kartu layanan | Grid 6/4/2 kolom, ilustrasi bulat 112 × 112 px | Katalog 10 entri |
| Picker harga | Chip kota, tab kategori, tombol kecepatan | Daftar dan indikator ketersediaan berubah |
| Daftar harga | Baris nama dan harga hasil seleksi | Sampel Reguler Bandung dan Bekasi berbeda; Quick Premium Bandung kosong |
| Wizard | Form putih 682 px desktop, sudut 30 px | Detail, Identitas, Cek dan kirim |
| Dropdown | Select native tersembunyi visual 1 × 1 px dan tombol custom | Pemilihan outlet/perincian form memengaruhi state |
| Keranjang | Status kosong lalu ringkasan jumlah layanan/kantong | Penambahan satu paket kiloan teruji |
| Syarat | Tautan ke rute Syarat & Ketentuan tercatat di DOM dan CTA persetujuan tampil di pratinjau | Lihat peta reservasi untuk batas uji |
| Testimoni | Section tersendiri setelah pembayaran | Tinggi 1.445 px desktop dan 3.211 px pada 390 px; kontrol tambahan belum divalidasi |
| Outlet | Chip kota, pencarian, dan kartu | Bekasi memperlihatkan dua outlet. Kueri nihil memiliki state kosong |
| Footer | Blok teal, tinggi 374 px desktop dan 806 px pada 390 px | Kumpulan tautan tercatat dalam bukti |
| Elemen melayang | Status lokasi dan komponen chat terlihat sebagai affordance | Geolokasi dan pengiriman chat belum diuji |

Ukuran adalah contoh dari 1440 px kecuali disebut lain. [Bukti browser](evidence/browser.json)


Tangkapan juga memperlihatkan pemberitahuan pilihan Bahasa Inggris di kiri atas, sakelar ID/EN di kiri bawah, dan tombol WhatsApp di kanan bawah. Ketiganya tampak pada profil Chromium baru. Perilaku alih bahasa dan persistensi pilihan belum diuji. [Contoh desktop](screenshots/desktop/1440-layanan.png)
