# Rancangan arsitektur

**Status usulan.** Satu aplikasi frontend modular dengan satu build sudah mencakup enam rute publik. Komponen membaca data melalui fungsi per fitur. Pemisahan ini memungkinkan sumber harga atau outlet berubah dari fixture menjadi HTTP sambil mempertahankan markup dan perilaku tampilan.

## Struktur yang diusulkan

Pohon ini menggambarkan lokasi tanggung jawab ketika implementasi disetujui. Direktori server dan area internal baru diperlukan ketika kebutuhannya tersedia.

```text
docs/
  rea-reference/chingu-laundry/    bukti pengukuran dan screenshot
  architecture-planning/          keputusan yang sedang ditinjau
apps/
  web/
    src/
      app/                        router dan layout publik
      pages/                      home, outlet, status, artikel, kemitraan, syarat
      features/
        pricing/                  pilihan, pencarian harga, panel harga
        reservation/              draft, editor, keranjang, validasi, pratinjau
        outlets/                  daftar, filter, pencarian, kartu
      components/                 header, footer, dialog, tombol, field
      styles/                     font, token, aturan global minimum
      assets/                     gambar dan font yang disetujui
      data/                       fixture dengan rujukan bukti per kelompok
    tests/                        pengujian komponen, alur dan screenshot
  api/                            opsi setelah kebutuhan server disetujui
```

Tempatkan CSS Module bersama komponen pemiliknya. Section statis yang hanya muncul di beranda dapat tinggal bersama halaman. Ekstrak ke komponen bersama ketika struktur dan perilakunya memang dipakai ulang, misalnya direktori dan reservasi pada beranda dan halaman Outlet. [Struktur halaman](../rea-reference/chingu-laundry/PAGE_STRUCTURE.md) · [Inventaris komponen](../rea-reference/chingu-laundry/COMPONENT_INVENTORY.md)

## Navigasi dan state

| Wilayah | Pemilik state dan kontrak | Perilaku yang diuji |
| --- | --- | --- |
| Enam rute publik | React Router dengan URL biasa. Beranda memakai anchor HTML untuk layanan, harga, outlet dan pesan. | Buka URL langsung, refresh, kembali/maju, masuk ke hash dari rute lain. Anchor dan tombol kembali harus dapat bekerja bersama. |
| Harga | State lokal kota, kategori dan kecepatan. Fungsi pencarian mengambil kombinasi dan mengembalikan harga beserta satuan, status tidak tersedia, atau data belum disurvei. | Sampel Cuci Kering Lipat Reguler berbeda antara Bandung dan Bekasi. Quick tetap terpilih saat berpindah kategori pada skenario tercatat. |
| Reservasi | Reducer per wizard memiliki tahap aktif, baris keranjang dan draft identitas. Validator per langkah mengembalikan kesalahan per field dan ringkasan. Pratinjau membaca draft yang sama. | Keranjang kosong menahan langkah pertama. Dua kantong pada satu layanan terbaca di ringkasan. Data dipertahankan selama pengguna bolak-balik dalam wizard. |
| Outlet | Daftar sumber bersama. Kota dan teks pencarian lokal ke komponen. Jumlah hasil diturunkan dari daftar terfilter. | Bekasi menampilkan dua outlet pada sampel. Pencarian tanpa kecocokan memberi jumlah nol dan pesan kosong. |
| Modal dan menu | State lokal buka/tutup. Tombol pemicu dan dialog memiliki label, urutan fokus serta pengembalian fokus. | Uji dengan pointer dan keyboard. Catat hasil menu mobile dan hash yang ambigu untuk dibandingkan ulang. |

Reducer dan validasi per tahap adalah usulan implementasi. Data identitas contoh cukup berada di memori selama pengujian. Gunakan validasi native untuk tipe yang sesuai dan fungsi lintas-field untuk isi keranjang serta aturan per langkah. Validasi server menjadi wajib bagi data yang kelak ditulis ke server. Tambahkan pustaka formulir atau store global hanya bila ada masalah konkret yang tidak lagi tertangani secara lokal. [Interaksi REA](../rea-reference/chingu-laundry/INTERACTION_SPECIFICATION.md)

## Aset dan batas integrasi

Setiap gambar yang digunakan mempunyai identitas sumber, dimensi intrinsik bila diketahui, ukuran kotak render, aturan cropping, dan status izin. Contohnya ilustrasi layanan beragam rasio namun ditempatkan pada bulatan 112 × 112 px. Logo referensi berukuran intrinsik 420 × 133 px. Placeholder memperoleh ukuran kotak yang sama sehingga layout dapat diuji sebelum aset tersedia. Baseline visual menandai area placeholder agar selisihnya tetap terlihat dalam laporan. [Inventaris aset](../rea-reference/chingu-laundry/ASSET_INVENTORY.md) · [Spesifikasi UI](../rea-reference/chingu-laundry/UI_UX_SPECIFICATION.md)

Aliran pembacaan yang diusulkan adalah halaman → fitur → fungsi pengambilan data → fixture. Bila API disetujui, implementasi fungsi terakhir memanggil server. Pemetaan respons menjadi model tampilan tetap berada di fitur. Bukti untuk Cek Status saat ini hanya mencakup layar awal. Handoff WhatsApp, geolokasi dan alih bahasa memiliki batas pengujian tersendiri. [Peta reservasi](../rea-reference/chingu-laundry/interaction-maps/reservation.md)

Apabila admin atau kasir menjadi ruang lingkup, tambahkan layout dan kelompok rute internal sesuai kebutuhan yang sudah ditetapkan. Gunakan API sebagai pemilik aturan tulis dan otorisasi. Pilih penyedia identitas, sesi, dan hak akses setelah aktor dan tindakannya diketahui. Pisahkan aplikasi internal sebagai build lain hanya jika jadwal rilis atau akses operasionalnya memang berbeda.
