# Belajar JINJA Laundry dari HP

Buka [PPT JINJA Laundry di Canva](https://www.canva.com/d/iNxrWEO-Z54Caji) di tab kedua. Saat latihan, baca bagian kutipan dengan suara keras, lalu ulangi sambil menunjuk gambar tanpa melihat naskah. Angka harga berikut adalah contoh latihan untuk pesanan antar sendiri.

## Naskah saya untuk 10 slide

### 1. Pembukaan

> Selamat pagi, Bapak dan Ibu. Saya akan menunjukkan bagaimana JINJA Laundry membantu pelanggan dan toko menyepakati biaya cucian. Misalnya pelanggan memperkirakan cuciannya 2 kg. Saat ditimbang toko, ternyata 3 kg. Lewat contoh ini, saya akan menjelaskan bagaimana pelanggan tahu biayanya berubah dan siapa yang berhak menyetujuinya.

### 2. Daftar isi

> Saya mulai dari masalahnya. Sesudah itu saya akan mengikuti satu pesanan lewat tiga gambar. Di ERD saya tunjukkan tempat pesanan disimpan. Di DFD saya ikuti perjalanan informasi timbangnya. Di use case saya tunjukkan orang yang mengambil keputusan. Terakhir, saya perlihatkan tampilannya.

### 3. Latar belakang dan tujuan

> Di Surabaya, setiap toko bisa punya tarif, waktu pengerjaan, dan area jemput yang berbeda. Kami membuat website supaya pelanggan bisa membandingkannya sebelum memesan. Ambil contoh tarif Rp8.000 per kg. Untuk 2 kg estimasinya Rp16.000. Setelah ditimbang 3 kg, usulan barunya Rp24.000. Pelanggan perlu melihat asal selisih Rp8.000 itu sebelum cucian diproses.

### 4. Manfaat

> Pelanggan bisa memeriksa biaya dan melihat perkembangan cucian. Mitra mencatat berat aktual pada pesanan yang tepat dan memantau laporan tokonya. Admin bisa mengawasi kegiatan lintas toko sesuai kewenangannya. Sekarang saya tunjukkan bagaimana sistem mengenali toko dan pelanggan untuk satu pesanan.

### 5. ERD

*Tunjuk kotak `orders`, lalu ikuti garis ke `accounts` dan `shops`.*

> Satu baris di orders mewakili satu pesanan. Kalau saya mau tahu siapa yang memesan, saya ikuti customer_id ke id di accounts. Kalau saya mau tahu toko tujuannya, saya ikuti shop_id ke id di shops. Satu pelanggan bisa baru mendaftar dan belum punya pesanan, lalu minggu depan memesan tiga kali. Itu cara membaca nol sampai banyak. Dari sisi pesanan, satu pesanan memiliki satu pelanggan dan satu toko.

**Kalau penguji menunjuk kolom lain.** Primary key adalah identitas unik sebuah baris, misalnya `orders.id`. Foreign key adalah kolom yang merujuk ke baris di tabel lain, misalnya `order_events.order_id`. Satu nomor pesanan dapat muncul di banyak baris riwayat karena timbang, persetujuan, dan serah terima terjadi pada waktu berbeda. [Lihat skema PostgreSQL](../backend/schema.sql)

### 6. DFD level 0

*Tunjuk pelanggan, lingkaran sistem, lalu baca satu panah pergi dan satu panah kembali.*

> Pelanggan mengirim pilihan layanan dan data pesanan ke JINJA Laundry. Sistem mengembalikan nomor pesanan dan estimasi. Saat mitra mengirim hasil timbang, sistem menyampaikan usulan biaya ke pelanggan. Pelanggan kemudian mengirim keputusan. Pihak luar lainnya adalah Super Admin untuk pengawasan dan Midtrans Sandbox untuk pembayaran simulasi.

**Cara membaca panah.** Ucapkan pengirim, nama data, dan penerima. Contohnya, “Mitra mengirim berat aktual 3 kg ke sistem.” Cucian fisik diserahkan di toko atau dijemput. Yang melintasi panah pada gambar adalah informasinya.

### 7. DFD level 1

> Sekarang saya buka isi lingkaran tadi. Proses 1.0 membaca katalog di D1 shops. Proses 2.0 mencatat pesanan ke D2 orders. Proses 3.0 menangani verifikasi pembayaran. Pada proses 4.0, toko mengelola cucian sampai serah terima, dan kejadian pesanan dapat dicatat di D3 order_events. Setelah selesai, proses 5.0 menangani ulasan di D4 order_reviews.

> Kalau saya ingin menunjukkan akses akun, saya tunjuk proses 6.0 dan D5 accounts. Untuk komisi, laporan, dan pencairan, saya tunjuk proses 7.0 dan D6 commission_settings. Nomor proses memudahkan kita menemukan bagian gambar. Pengguna tetap bisa masuk akun sebelum memesan.

**Jika simbol D2 muncul beberapa kali**, cocokkan kode dan namanya. Beberapa proses menggunakan penyimpanan pesanan yang sama. [Buka diagram DFD dua level](./DFD-Jinja-Laundry.drawio)

### 8. Use case, aktor, dan role

> Saya mulai dari Pengunjung. Dia sudah menjadi aktor karena bisa mencari toko dan melihat tarif sebelum login. Setelah masuk sebagai Pelanggan, dia bisa memesan dan memutuskan apakah usulan Rp24.000 disetujui. Mitra mencatat hasil timbang di tokonya. Admin mengawasi operasional sesuai aksesnya.

**Jawaban singkat tentang aktor dan role.** “Aktor menjelaskan siapa yang berinteraksi dengan sistem dan apa tujuannya. Role adalah peran pada akun yang dipakai aplikasi saat memeriksa hak akses. Dua orang bisa sama-sama memiliki role pelanggan, tetapi masing-masing hanya boleh menyetujui biaya pesanannya sendiri.” [Lihat pemeriksaan di changeOrder](../backend/domain.mjs)

### 9. Tampilan website

> Di beranda, saya tunjukkan tempat pelanggan memilih toko dan membaca tarif. Di dashboard mitra, saya cari pesanan yang ditujukan ke toko itu. Di dashboard admin, saya tunjukkan pemantauan lintas toko. Kalau saya berpindah dari tampilan mitra ke pelanggan, perhatikan nomor pesanannya. Nomornya sama, tetapi tindakan yang tersedia mengikuti akun yang sedang masuk.

### 10. Kesimpulan

> Tadi perkiraannya 2 kg, sedangkan hasil timbangnya 3 kg. Pelanggan bisa memeriksa selisih biaya, mitra bisa melihat keputusan pelanggan sebelum memproses cucian, dan riwayatnya terhubung ke satu pesanan. Itulah contoh bagaimana rancangan di diagram dipakai di website kami. Terima kasih. Saya siap menunjukkan alurnya.

## Mengikuti satu pesanan sampai ke kode

1. **Tampilan.** Saat jumlah berubah, React memperbarui rincian biaya. Formulir mengirim ID toko, ID layanan, jumlah, dan estimasi melalui `POST /api/orders`. Cari `expectedTotal` di [formulir reservasi](../frontend/src/Reservation.tsx).
2. **API.** Fastify menerima permintaan. Backend mencari toko dan memanggil `makeOrder` untuk menghitung biaya dari katalog server. Jika estimasi pelanggan sudah berbeda, respons 409 meminta pelanggan memeriksa total baru. Cari `body.expectedTotal` di [penanganan API](../backend/api.mjs).
3. **Database.** PostgreSQL menyimpan identitas pelanggan dan toko di kolom relasional. Rincian seperti harga layanan ketika dipesan ikut masuk ke dokumen pesanan. Perubahan tarif katalog sesudahnya tidak mengganti harga yang telah disalin.
4. **Timbang ulang.** Untuk contoh tadi, `estimatedTotal` tetap 16000, `proposedTotal` menjadi 24000, dan `weightStatus` menjadi `pending`. Nilai `total` masih 16000. Setelah pelanggan menyetujui nominal yang sama dengan usulan terkini, `total` menjadi 24000 dan `weightStatus` menjadi `approved`. Cari `weigh`, `approve`, dan `process` di [aturan pesanan](../backend/domain.mjs).

## Pertanyaan penguji untuk latihan

**Mengapa validasi harus ada di backend kalau frontend sudah menghitung?** Frontend membantu pelanggan melihat estimasi saat mengetik. Server memeriksa nilai memakai katalog dan aturan yang berlaku pada saat pemesanan. Coba jelaskan apa yang terjadi jika mitra mengganti tarif sementara pelanggan masih mengisi formulir.

**Bagaimana kalau tombol pesan ditekan dua kali?** Permintaan membawa `requestId`. Pengiriman ulang yang cocok mengembalikan pesanan yang sama. Penggunaan kembali identitas itu untuk rincian berbeda ditolak. Database memiliki batas unik untuk pasangan pelanggan dan identitas permintaan.

**Bagaimana kalau biaya setelah timbang sama?** Backend langsung memberi status timbang `approved`. Jika total berbeda, backend menunggu keputusan. Jika ditolak, status timbang menjadi `declined`. Mitra dapat memeriksa timbangannya lagi atau menolak pesanan dengan alasan.

**Apakah 1,5 selalu valid?** Untuk kilogram, 1,5 bisa diterima. Untuk layanan per potong, jumlah harus bilangan bulat. Jika tipe atau nilai masukan tidak memenuhi aturan, server dapat memberi respons 422.

**Apa bedanya 403, 409, dan 422?** Contoh 403 adalah tindakan perubahan yang ditolak karena akun tidak berhak. Contoh 409 adalah usaha memproses cucian kiloan ketika persetujuan masih tertunda. Contoh 422 adalah tarif nol atau jumlah potong pecahan.

**Apakah pembayaran demo memindahkan uang sungguhan?** Proyek memakai Midtrans Sandbox untuk simulasi. Pada pemesanan baru, antar sendiri mulai dari Menunggu pembayaran. Jemput–antar mulai dari Menunggu jadwal karena mitra perlu mengonfirmasi jadwal sebelum pembayaran.

**Kapan pesanan selesai?** Mitra mencatat serah terima sehingga status menjadi Sudah diserahkan. Pelanggan mengonfirmasi penerimaan, lalu status menjadi Selesai. Kedua tindakan itu memberi catatan dari pihak yang menyerahkan dan yang menerima.

## Latihan demo dan cara masuk

1. Sebelum presentasi, siapkan Node.js 26, PostgreSQL 18, serta database lokal khusus demo. Simpan konfigurasi privat di laptop. Dari folder yang berisi package.json, jalankan `npm ci` saat persiapan awal, lalu `npm run dev`. Buka alamat Local yang dicetak Vite. [Petunjuk menjalankan proyek](../README.md)
2. Gunakan `JINJA_DEMO=1` pada database latihan untuk pilihan akun demo. Klik **Masuk → Coba akun demo**, pilih pelanggan, lalu klik **Masuk**. Untuk memperlihatkan riwayat contoh, siapkan lebih awal dengan `npm run demo:orders -- --reviews-only` pada database demo dan buka **Pesanan saya** sebagai alvino.
3. Pakai profil browser kedua untuk mitra toko yang sesuai, dan profil ketiga untuk akun admin latihan. Untuk demo timbang, siapkan pesanan kiloan berstatus **Diterima** yang belum ditimbang. Tunjukkan nomor yang sama di layar pelanggan dan mitra. Riwayat pembelian yang sudah selesai berguna untuk menjelaskan ulasan.
4. Masukkan berat baru dari akun mitra, segarkan rincian pelanggan, baca estimasi dan usulan, lalu setujui. Kembali ke akun mitra dan perlihatkan perubahan tindakan yang tersedia.
5. Jika situs gagal memuat data, periksa `http://localhost:3001/health` pada port backend bawaan. Hasil `{"ok":true}` menunjukkan backend dapat menghubungi database. Pembuatan pesanan baru juga membutuhkan gateway Sandbox yang sudah dikonfigurasi. Siapkan pesanan latihan terlebih dahulu jika ingin mulai demo langsung di tahap timbang.

## Dua latihan live coding

### Frontend dalam satu perubahan

Buka reservasi dan pilih layanan sampai rincian biaya tampil. Catat nominalnya. Di [Reservation.tsx](../frontend/src/Reservation.tsx), cari `Estimasi total` pada elemen `cost-total`. Ganti teks itu menjadi **Estimasi biaya pesanan** dan simpan. Perlihatkan label yang berubah serta nominal yang tetap sama. Lalu tambah jumlah dari 2 ke 3 dan jelaskan kenapa nominal ikut berubah. Jalankan `npm run build` untuk memeriksa TypeScript dan build frontend.

> “Saya mengubah keterangan yang dibaca pelanggan. Nilainya ditampilkan oleh rupiah(total). Saya uji dua hal, yaitu apakah label baru terlihat dan apakah hitungannya tetap mengikuti jumlah cucian.”

### Backend dengan dua nilai uji

Pada salinan latihan, buka [domain.mjs](../backend/domain.mjs), cari `checkedService`. Setelah pemeriksaan satuan dan sebelum pemeriksaan rentang harga, tambahkan satu kondisi berikut.

```js
if (body.price === 0) fail(422, 'Tarif layanan harus lebih dari nol.');
```

Dari root proyek, ketik `node` untuk membuka terminal interaktif Node. Jalankan contoh ini sebelum edit, lalu ulangi setelah edit dalam sesi Node baru.

```js
const { checkedService } = await import('./backend/domain.mjs');
const layanan = { name: 'Cuci', unit: 'kg', eta: '1 hari', available: true };
checkedService({ ...layanan, price: 1 }, 'latihan').price
try {
  checkedService({ ...layanan, price: 0 }, 'latihan');
} catch (error) {
  console.log(error.status, error.message);
}
```

Harga 1 harus tetap menghasilkan 1. Harga 0 sudah ditolak sejak awal, tetapi sesudah edit pesan 422 menjadi lebih spesifik. Ketik `.exit` untuk keluar. Jika memeriksa melalui aplikasi, hentikan dan jalankan kembali `npm run dev` agar backend memuat edit. Jika hasil meleset, baca galat pertama dan batalkan hanya edit latihanmu di editor. Gunakan data simulasi dan tutup file konfigurasi privat sebelum berbagi layar.

## Mulai sesi belajar di HP

Salin pesan ini ke chat yang dapat membaca repositori, atau tempel bagian materi yang ingin dipelajari ke chat biasa.

> Dampingi aku latihan presentasi menggunakan docs/Belajar-JINJA-Laundry.md. Aku yang akan menjelaskan di depan guru. Mulai dari slide 5. Minta aku menjelaskan hubungan pelanggan, pesanan, dan toko dalam 30 detik. Tunggu jawabanku. Setelah itu, sebutkan satu bagian yang sudah tepat, koreksi bagian yang keliru memakai contoh 2 kg menjadi 3 kg, lalu ajukan satu pertanyaan lanjutan. Pindah ke slide berikutnya setelah aku bisa menjawab.
