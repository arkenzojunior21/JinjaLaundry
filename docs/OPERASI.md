# JINJA Laundry · Alur dan persyaratan demo

Versi ini menggunakan migrasi PostgreSQL 13. Struktur inti berasal dari `schema.sql`, dilanjutkan migrasi di `backend/postgres.mjs`. Presentasi memakai database utama dan pembayaran Midtrans Sandbox. Gunakan [panduan demo](PRESENTASI.md).

## Tujuan dan aturan penerimaan

| Pelaku | Skenario | Hasil yang diperiksa |
|---|---|---|
| Pelanggan | Cari toko, bandingkan tiga kilogram cuci lipat dengan ongkir dan pilih waktu | Hanya layanan tersedia masuk keranjang. Toko meninjau jam dan kapasitas diperiksa ulang. |
| Pelanggan | Centang JINJA10 di demo, muat ulang, kirim dua kali dengan kunci sama | Satu pesanan dengan tarif unit 90% dibulatkan ke rupiah, ongkir utuh. Harga ini dipakai kembali saat timbang. |
| Mitra | Konfirmasi kunjungan, catat kantong, timbang dan proses | Harus ada penerimaan. Setiap kantong memiliki QR yang dibentuk dari nomor pesanan dan urutan kantong. |
| Kurir | Masuk menggunakan akun buatan mitra, berangkat, tiba dan catat penyerahan | Hanya tugas yang diberikan, diurutkan menurut waktu. Bukti berupa nama pemberi atau penerima. Titik lokasi dibagikan secara sukarela dan sementara. |
| Admin | Periksa tiket, tinjau foto dan selesaikan pengembalian | Riwayat tetap ada. Nominal tidak dapat melampaui sisa pembayaran. |
| Admin keuangan | Periksa penyelesaian dan pencairan | Tidak ada pencairan saat komplain atau selisih terbuka, atau sebelum pesanan selesai. |

## Diagram aliran data

```mermaid
flowchart LR
    C[Pelanggan] -->|Keranjang, jadwal, persetujuan| A[API pesanan]
    M[Mitra] -->|Katalog, kapasitas, proses| A
    M -->|Penugasan| K[API kurir]
    D[Kurir] -->|Kunjungan dan bukti| K
    K --> O[(Pesanan dan peristiwa)]
    A <--> O
    A <-->|Tagihan dan status| G[Midtrans Sandbox]
    O --> N[Notifikasi sesuai preferensi]
    N --> C
    N --> M
    C -->|Tiket| H[Bantuan]
    H <--> O
    H --> E[(Foto privat)]
    B[Admin] --> H
    B --> F[Rekonsiliasi dan pencairan simulasi]
    F <--> O
```

## Relasi utama

```mermaid
erDiagram
    SHOPS o|--o{ ACCOUNTS : menaungi
    SHOPS ||--o{ SHOP_RESOURCES : mengelola
    SHOPS ||--o{ ORDERS : menerima
    ACCOUNTS ||--o{ ORDERS : memesan
    ACCOUNTS ||--o{ SESSIONS : memiliki
    ACCOUNTS ||--o| NOTIFICATION_PREFERENCES : memilih
    ACCOUNTS ||--o| LAUNDRY_PLANS : menjadwalkan
    ACCOUNTS o|--o{ ACCOUNTS : merujuk
    ORDERS ||--o{ LAUNDRY_PLANS : sumber
    ORDERS ||--o{ ORDER_EVENTS : merekam
    ORDERS ||--o{ TICKET_EVIDENCE : menyimpan
    ORDERS ||--o| ORDER_REVIEWS : dinilai
    ORDERS ||--o| RECEIPT_LINKS : dibagikan
```

Akun pelanggan dan admin dapat tidak memiliki toko. Data tahap produksi, kunjungan, tiket, timbang, pembayaran, penyesuaian, komisi dan pencairan tersimpan di dokumen pesanan. Penugasan kurir memakai ID akun yang dipilih mitra. Satu rencana berkala per pelanggan mengacu pada satu transaksi selesai.

## Pengoperasian

1. Gunakan jalur pelanggan untuk memesan. Mitra menyetujui pesanan antar sendiri atau mengonfirmasi jadwal jemput sebelum pelanggan membayar. Pengajuan ulang dari nota tersedia sebelum tagihan aktif atau setelah kedaluwarsa.
2. Buat akun lewat **Kurir toko**. Setelah pembayaran, buka tugas di antrean dan pilih **Tugaskan ke akun kurir**. Saat tugas berakhir, akses kurir ke data tugas ditutup. Pelanggan dan mitra dapat mengusulkan jadwal baru untuk kunjungan yang sudah dibayar. Pihak lain menyetujui atau menolak, dan pengusul dapat menarik usulan. Selesaikan usulan sebelum kurir berangkat. Tugaskan kembali kurir setelah jadwal baru disetujui.
3. Buka **Penerimaan kantong**. Isi jumlah, label dan kondisi. Unduh QR per kantong bila diperlukan. Simpan berat aktual. Jika total berubah, buka pesanan pelanggan, tinjau dan setujui atau tolak. Catat penyelesaian selisih sesuai pihak yang menangani. Mitra bisa mencatat tahap mesin dan rak, termasuk pemeriksaan kualitas dan cuci ulang.
4. Pindai atau masukkan kode setiap kantong dan catat jumlah yang diserahkan. Server mencocokkan seluruh kode dengan pesanan. Pelanggan dapat mengonfirmasi penerimaan. Jika tidak ada sengketa atau selisih terbuka, pemeliharaan menyelesaikan pesanan otomatis setelah 24 jam sejak serah terima. Pesanan lama tanpa batas sanggah tetap memerlukan tindakan eksplisit.
5. Komisi dihitung dari tarif tersimpan pada pesanan. Dana tersedia dihitung sesudah memperhitungkan biaya, pembayaran tambahan yang diterima langsung toko dan pencairan sebelumnya. Laporan operasional menghitung serah terima sebagai pemenuhan layanan, terpisah dari kelayakan pencairan.
6. Foto komplain dibatasi tiga per tiket dan 2 MB per foto. Akses berakhir setelah 30 hari. File asli dapat mengandung metadata. Gunakan foto contoh. Pengingat dan paket berkala membuka draf yang memerlukan konfirmasi ulang, tanpa debit otomatis.

Admin keuangan dapat membuka **Pencairan Mitra → Rekonsiliasi transaksi Sandbox** untuk membandingkan laporan settlement harian dengan catatan pembayaran. Unggah CSV dua kolom `order_id,gross_amount`. Sistem membandingkan tanggal verifikasi internal dalam WIB.

## Batas pengujian

Durasi menit dan jam mengikuti rentang kerja WIB yang tersedia pada konfigurasi antar-jemput. Hari dihitung sebagai hari kalender dengan penyesuaian waktu tutup dan libur. Tanpa konfigurasi jam, sistem menggunakan hari penuh. Waktu produksi dihitung sejak penerimaan. Estimasi sebelum pemesanan memperhitungkan antrean cucian yang sudah diterima dan mengasumsikan satu pesanan per mesin.

Kurir dapat berbagi lokasi sekali atau mengaktifkan pembaruan setiap 30 detik selama maksimal 15 menit saat halaman terbuka. ETA perjalanan memakai jarak garis lurus dan asumsi 20 km/jam. Pencatatan mesin, bahan dan tahap masih manual. Pengujian browser menggunakan Chrome dan ukuran layar simulasi. Pengujian lapangan tetap diperlukan untuk perangkat fisik, printer label, notifikasi sistem, koneksi lambat dan beban tinggi.
