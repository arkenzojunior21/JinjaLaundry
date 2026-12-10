# Audit JINJA Laundry — 9 Desember 2026

## A. Executive summary

**Keputusan rilis: layak untuk pilot terawasi dengan data dan pembayaran simulasi. Tunda penerimaan dana pelanggan nyata.** Pemesanan, persetujuan timbang, serah terima, serta pencatatan pencairan QRIS bekerja pada alur yang diuji. Risiko terbesar muncul ketika pembayaran membutuhkan tindakan manusia. Tagihan manual yang ditinggalkan tetap aktif, antrean dapat menyatakan semua transfer telah diperiksa ketika masih ada pekerjaan, dan satu pencatatan transfer belum membuktikan bahwa mutasi bank hanya dipakai sekali.

Audit mencakup working tree pada basis Git `102c7a6`, termasuk perubahan lokal dan modul baru yang belum di-commit. Hasil ini berlaku untuk gabungan file tersebut. Dokumen PRD memberi konteks bisnis. Implementasi, hasil uji, dan pengamatan browser menjadi dasar putusan. P0 berarti insiden kritis atau jalur kerugian serius yang sudah terbukti. Tidak ditemukan P0 terverifikasi pada sampel ini. P1 di bawah cukup untuk menahan peluncuran.

### Pemeriksaan yang dijalankan

| Pemeriksaan | Hasil dan batas bukti |
|---|---|
| Build dan tipe | `npm run build` lulus dengan Node 26.13.1. Kedua proyek TypeScript diperiksa, Vite menghasilkan JS utama 518,48 kB atau 158,79 kB gzip dan CSS 130,24 kB atau 32,59 kB gzip. Ada peringatan ukuran chunk. Backend inti banyak memakai MJS. Build tidak membuktikan semua kontrak runtime benar. |
| API, data, keamanan akun | `npm test` lulus 3 dari 3 skenario gabungan dengan PostgreSQL lokal dan skema temporer. Meliputi submit paralel, harga berubah, hak akses pelanggan/toko, penolakan transisi, berat usang, pengulangan webhook, nominal pencairan keliru, pencairan kedua, sesi kedaluwarsa, pemulihan akun dan asal permintaan. |
| Browser | `npm run test:browser` lulus kedua skenario Chrome. Mencakup direktori, peta, perbandingan tarif, nota perangkat kedua, pembayaran demo, kunjungan, timbang, riwayat, ruang admin/mitra pada ponsel serta registrasi dan perubahan kata sandi tanpa demo. |
| Batas data | Skema sementara dengan 51 pembayaran satu toko. Satu transaksi tertua menunggu verifikasi. Ringkasan SQL memberi 1, halaman pertama berisi 50 pembayaran dan 0 yang menunggu. Tagihan BNI berusia 48 jam tetap Menunggu pembayaran setelah maintenance. |
| UI dan koneksi | Beranda hasil build pada 360, 768 dan 1366 piksel tidak meluber horizontal. Pada 360 piksel tombol Pesan terlihat di header, sementara bagian awal layar didominasi ilustrasi dan simulasi berat. Kegagalan permintaan katalog menghasilkan peringatan. Tombol Coba lagi memuat toko setelah koneksi dipulihkan. Sampel LCP sementara di localhost masing-masing 388, 152 dan 108 ms, satu sesi Chrome dengan cache yang dapat digunakan kembali. Ini belum mengukur distribusi pengguna, INP, CLS atau latensi seluler. |
| Dependency dan lint | `npm audit` melaporkan 0 advisory pada 218 dependency dalam hasil pemeriksaan. Tidak tersedia skrip lint di package.json. Audit dependency merupakan pemeriksaan registri pada saat dijalankan. |
| Backup dan restore | Skrip backup membuat dump skema sintetis. Skrip verify-restore berhasil memulihkannya ke database sementara tersendiri. Hasil sesuai fixture, yakni 11 akun, 8 toko dan 52 pesanan. Retensi di luar host, jadwal aktual, isi setiap transaksi serta pemulihan layanan penuh belum dibuktikan. |
| Batas operasional | Belum ada bukti settlement dari merchant/bank sebenarnya, deliverability SMTP dan push, HTTPS publik, alarm produksi, performa pada trafik riil, Safari/Firefox, pengujian pembaca layar atau observasi pengguna toko. Tidak dilakukan deployment maupun perubahan sumber aplikasi. |

## B. Project architecture

Marketplace laundry Surabaya. Pengunjung memilih toko berdasarkan area, harga, satuan dan layanan. Pelanggan membuat pesanan pada satu toko. Mitra memenuhi pesanan dan mengelola katalog. Platform mengawasi transaksi dan mencatat pencairan dana merchant pusat.

| Lapisan | Implementasi dan konsekuensi |
|---|---|
| Browser | React 19, TypeScript, Vite, CSS, Leaflet. Navigasi hash di `frontend/src/main.tsx` menghubungkan direktori, toko, reservasi, nota, akun, artikel dan ruang kerja. State lokal dan sessionStorage menyimpan draft per pemilik. Komponen memuat JSON dengan cookie same-origin. Nota aktif memeriksa status setiap 5 detik, daftar pelanggan 15 detik, ruang staf 20 detik. |
| HTTP dan domain | Fastify di `backend/index.ts`; dispatcher di `api.mjs` memeriksa identitas, role, kepemilikan dan tindakan. `domain.mjs` menghitung harga dari katalog dan mengatur status timbang, pengerjaan serta logistik. Pembayaran, pengecualian dan pencairan ditangani di dispatcher. Respons validasi umumnya 422, konflik 409, sesi 401, akses 403 atau objek di luar cakupan 404. |
| PostgreSQL | Satu toko memiliki banyak pesanan dan akun mitra merujuk ke toko. Setiap pesanan merujuk toko serta pelanggan lewat FK. JSONB menyimpan snapshot barang, tarif, jadwal, pembayaran, selisih dan pencairan. Unique pada pelanggan + request ID, advisory lock saat membuat pesanan dan row lock saat mengubahnya. Indeks toko/pelanggan + sequence mendukung pagination. Riwayat pesanan, aktivitas operator, sesi, alamat, tautan nota dan antrean push terpisah. Status dan nominal di JSONB banyak bergantung pada validasi aplikasi. Penonaktifan toko mempertahankan histori. |
| Integrasi | Midtrans QRIS memakai referensi per percobaan, signature webhook, pemeriksaan status server ke server, validasi IDR/nominal dan timeout 7 detik. Rekening toko dan QRIS statis diverifikasi manual oleh mitra. Email untuk verifikasi/pemulihan, Web Push via antrean dari event PostgreSQL. Peta dan pin mendukung pemilihan lokasi. |
| Operasi | Render Blueprint, GitHub Actions dengan PostgreSQL, endpoint kesehatan DB dan log stdout. Migrasi dilindungi advisory lock dan versi. Worker maintenance berjalan pada proses API, memakai SKIP LOCKED. Lingkungan lokal/demo dan produksi punya kontrol tersendiri. |

## C. Role dan alur pengguna

| Aktor | Awal, tindakan, hasil dan pengecualian |
|---|---|
| Pengunjung | Telusuri direktori/peta, bandingkan layanan dan estimasi, lalu masuk atau daftar untuk memesan. Area jemput membatasi pilihan toko. Toko nonaktif tersembunyi dari katalog umum. |
| Pelanggan | Daftar/masuk → pilih toko, kg/pcs, metode, kontak dan jadwal → tinjau estimasi → ajukan. Server memotret tarif toko dan mengecek estimasi yang dikirim. Request ID menjaga retry. Pelanggan melihat nota, melaporkan transfer manual, menyetujui/menolak nominal aktual, membatalkan sebelum ada tagihan, mengirim pengaduan dan melihat riwayat. |
| Mitra | Pendaftaran membuat toko nonaktif untuk diperiksa admin. Mitra mengatur layanan, tarif, foto, area, jam, kapasitas dan tujuan pembayaran. Ia memeriksa mutasi langsung, menjadwalkan kurir, menerima cucian, menimbang, memproses dan mencatat serah terima. Penolakan timbang dapat ditindaklanjuti dengan timbang ulang atau penolakan order. |
| Kurir | Nama kurir pergi dan kembali disimpan pada pesanan. Mitra mengoperasikan perubahan status dan mencatat kunjungan gagal. Skema akun hanya memiliki customer, partner, admin. Pertanggungjawaban kunjungan ada pada akun mitra. |
| Admin | Aktivasi/pengawasan toko, katalog, akun, bantuan, laporan lintas toko dan pencatatan transfer QRIS pusat. Konfigurasi dapat membatasi akses, mitra, konten, bantuan, dan keuangan. Verifikasi transfer langsung ke rekening toko tetap dilakukan mitra. |
| Sistem | Menerima webhook, memeriksa transaksi pending, mengakhiri permintaan tanpa tagihan, menulis event dan menjadwalkan push. Pembayaran dan serah terima memiliki status terpisah. |

**Simulasi antar sendiri.** Pengujian API merchant memilih layanan satuan, membuat tagihan QRIS, meminta sinkronisasi dua kali dan menghasilkan satu charge pada gateway tiruan. Webhook settlement mengubah pembayaran menjadi Lunas dan pesanan menjadi Menunggu konfirmasi. Mitra menerima → memproses → siap diambil → menyerahkan. Admin mencatat pencairan sesuai saldo. Nominal salah dan pencairan ulang ditolak. Pada transfer manual, laporan pelanggan memicu Menunggu verifikasi dan verifikasi mitra langsung membawa pesanan antar sendiri ke Diterima. Perbedaan ini memengaruhi hitungan tugas mitra.

**Simulasi jemput-antar.** Browser memesan 2 kg × Rp7.000 ditambah Rp12.000 ongkir, total Rp26.000. Mitra mengonfirmasi jadwal dan kurir. Setelah pembayaran BNI demo diverifikasi, pesanan bergerak melalui Siap dijemput → Dalam penjemputan → Diterima. Timbangan 3 kg menghasilkan Rp33.000, pelanggan menyetujui tambahan Rp7.000 pada perangkat kedua. Mitra mencatat penyelesaian selisih, memproses, menandai siap diantar, menjadwalkan pengembalian, mengirim dan menyerahkan. Pesanan kemudian ada di Riwayat dan keluar dari Pesanan aktif mitra. Dana transfer langsung masuk ke rekening toko sehingga alur ini selesai tanpa pencairan platform.

**Aturan uang.** Estimasi dan aktual menjumlahkan setiap baris yang dibulatkan ke rupiah ditambah satu ongkir. Hanya baris kg ditimbang ulang. Persetujuan menyertakan nominal usulan untuk menangkal persetujuan basi. Penolakan order lunas menghasilkan kewajiban refund sebesar pembayaran. Untuk QRIS pusat, sisa pencairan = pembayaran awal + bagian negatif selisih − pencairan terdahulu. Tambahan positif ditagih mitra. Pesanan harus sudah diserahkan/selesai, pengaduan tertutup dan selisih terselesaikan sebelum pencairan. Skema ini mengasumsikan tambahan positif memang diterima mitra dan biaya gateway/komisi ditanggung sesuai kesepakatan bisnis. Tidak ditemukan perhitungan komisi. Konfirmasikan pembagian biaya sebelum peluncuran.

## D. Project scorecard

Skor adalah penilaian atas bukti yang tersedia, dibulatkan per lima poin. Keyakinan tinggi memerlukan uji langsung atas fungsi utama. Kisaran menunjukkan keterbatasan bukti.

| Aspek | Nilai /100 | Keyakinan dan alasan |
|---|---:|---|
| Kesiapan bisnis | 60 | Sedang. Alur normal lengkap, pengecualian uang dan bukti bank masih lemah. |
| Alur pengguna | 75 | Tinggi untuk dua alur yang dijalankan. Pembatalan pascatagihan dan antrean lama bermasalah. |
| UI/UX | 70 | Sedang. Form, validasi, feedback dan navigasi ponsel diuji. Ada pesan kosong yang menyesatkan. Usability dengan operator belum diukur. |
| Frontend | 75 | Sedang. Build, retry katalog, pemulihan draft dan E2E tersedia. Filter halaman dan penanganan awal nota perlu diperbaiki. |
| Backend | 75 | Sedang–tinggi. Harga dan kepemilikan divalidasi server, pengulangan transaksi diuji. Pengecualian manual tersisa. |
| Database | 75 | Sedang. FK, unique, lock dan restore lokal terbukti. Bukti transaksi eksternal dan riwayat finansial terstruktur masih terbatas. |
| Integrasi API | 65–75 | Sedang. Kontrak internal dan gateway tiruan diuji. Konfigurasi merchant, SMTP dan push aktual belum diuji. |
| Keamanan | 65–75 | Sedang. Isolasi dasar, sesi, TOTP dan pembatasan login diuji. Cakupan baca admin terdelegasi perlu keputusan dan pengujian. |
| Performa | 60–75 | Rendah untuk skala. Bundle dan sampel lokal terukur. Persentil API, Core Web Vitals lapangan dan kapasitas transaksi belum tersedia. |
| Pengujian | 75 | Tinggi untuk inventaris lokal. API, browser dan pemulihan berjalan. Lint, uji beban, provider aktual dan browser kedua belum tercakup. |
| Maintainability | 65 | Sedang. Modul domain dan DB terpisah, tetapi transisi dan predikat antrean tersebar di beberapa file. |
| Kesiapan produksi | 50–60 | Sedang. Pipeline, health check dan backup tersedia. Konfigurasi admin serta rekonsiliasi dan operasi nyata belum terbukti. |

## E. Daftar temuan

ID menghubungkan kondisi, akar masalah dan dampak di tabel ini dengan estimasi, trade-off, kriteria keberhasilan dan prosedur uji ulang di bagian I. **Uji** berarti diamati melalui eksekusi lokal. **Kode** berarti perilaku ditelusuri pada implementasi. **Risiko** memerlukan data operasional atau keputusan pemilik.

| Prioritas | Modul | Masalah | Bukti/lokasi | Dampak | Solusi |
|---|---|---|---|---|---|
| P1 F1 | Pembayaran langsung | Tagihan manual yang ditinggalkan tidak memiliki jalur penutupan. Pembatalan pelanggan ditolak setelah objek payment ada. Maintenance hanya memilih order tanpa payment. | Uji 48 jam; backend/api.mjs aksi cancel, backend/maintenance.mjs:9 | Antrean terbuka tanpa akhir, slot berpotensi terhitung sampai kedaluwarsa waktunya, operator disuruh dihubungi tanpa tindakan penutup yang sesuai. | Sediakan batal/kedaluwarsa setelah pemeriksaan mutasi, dengan jalur rekonsiliasi untuk transfer terlambat. |
| P1 F2 | Dashboard | Verifikasi, status pencairan dan filter toko diterapkan sesudah pemotongan 50 baris. Urutan jadwal juga lokal per halaman. | Uji 51 pembayaran; backend/order-list.mjs, frontend/src/Staff.tsx:458, 497, 521, 573 | Shortcut menunjukkan ada pekerjaan, halaman tujuan dapat mengatakan semua transfer sudah diperiksa. Pencairan dan kunjungan lama bisa terlewat. | Filter, urutkan dan hitung di server sebelum menentukan cursor. |
| P1 F3 | Rekonsiliasi bank | Verifikasi transfer langsung hanya merekam aktor/waktu. Pencairan mencatat referensi teks per order setelah transfer eksternal; tidak ada pencocokan mutasi lintas order. | Kode backend/api.mjs aksi verify-transfer, record-payout dan backend/schema.sql. Uji menolak pencatatan pencairan kedua untuk order sama. | Satu mutasi dapat keliru dianggap melunasi dua pesanan. Dua operator dapat sudah mentransfer di bank sebelum aplikasi menolak catatan kedua. Kerugian aktual belum diamati. | Kaitkan mutasi unik ke pembayaran; reservasi tugas pencairan sebelum transfer, cocokkan hasil berdasarkan referensi bank dan jumlah. Dukung transfer gabungan dengan alokasi. |
| P1 F4 | Refund | Refund pengaduan mensyaratkan tidak ada objek balance atau payout sama sekali, termasuk selisih yang sudah ditutup. | Kode backend/api.mjs cabang support, pemeriksaan order.balance dan order.payout | Pelanggan yang pernah menyelesaikan selisih timbang tidak dapat menerima refund pengaduan melalui jalur ini. Setelah pencairan juga tidak ada alur koreksi. | Simpan penyesuaian berurutan dan tambah prosedur koreksi pascapencairan dengan penanggung dana eksplisit. |
| P1 F5 | Akses admin | Login admin produksi memerlukan secret TOTP per username. README bagian staging meminta membuat admin namun tidak menjelaskan provisioning TOTP. Blueprint tidak menyediakannya. | Kode backend/api.mjs:265, backend/create-admin.mjs, render.yaml. Uji TOTP valid dan penolakan penggunaan ulang ada di production.test.mjs. | Operator yang hanya mengikuti petunjuk dapat membuat akun tetapi gagal masuk saat perlu mengaktifkan toko atau mencairkan dana. | Selaraskan provisioning, distribusi privat, rotasi dan prosedur pemulihan dengan runbook. |
| P1 F6 | Akses admin terdelegasi | Scope memagari sebagian aksi, sedangkan pembacaan pesanan, laporan dan rincian tujuan pembayaran toko bergantung pada role admin umum. | Kode backend/api.mjs:36, 71, 109 dan reports/sales. Hak baca yang diinginkan per scope belum terdokumentasi. | Admin yang tugasnya mengelola konten dapat memperoleh data pelanggan atau finansial lintas toko di luar kebutuhan tugas. | Sepakati matriks baca/tulis dan batasi proyeksi data per tugas di server. |
| P2 F7 | Status operasional | Laporan transfer manual membuat status Menunggu konfirmasi sekaligus Menunggu verifikasi. Shortcut konfirmasi dan shortcut verifikasi menghitung pekerjaan yang sama walau penerimaan belum dapat dilakukan. | Kode backend/api.mjs:45, backend/order-list.mjs ringkasan, frontend/src/Staff.tsx:537 | Mitra melihat dua pekerjaan dan salah memilih antrean. Verifikasi transfer antar sendiri juga mengubah pesanan langsung ke Diterima tanpa bukti penerimaan kantong. | Hitung berdasarkan tindakan berikut per role dan pisahkan kedatangan fisik dari pelunasan bila toko membutuhkan bukti penerimaan. |
| P2 F8 | Laporan | Neto memasukkan seluruh penyesuaian tertutup pada tanggal pembuatan atau verifikasi awal. Tanggal penyelesaian selisih tidak menjadi dasar periode. | Kode backend/api.mjs:428 dan frontend/src/SalesReport.tsx | Laporan penjualan per pesanan berguna, tetapi pencocokan dengan mutasi harian akan berbeda saat refund terjadi bulan berikutnya. | Pertahankan laporan penjualan dan tambahkan buku pergerakan kas menurut tanggal transaksi, sumber dana dan referensi. |
| P2 F9 | UX kegagalan | Jika fetch pertama nota gagal, checkout hanya menampilkan pesan. Polling berhenti sebelum order tersedia. Daftar pelanggan mula-mula menampilkan keadaan kosong saat data masih dimuat. | Kode frontend/src/Receipt.tsx:13 dan frontend/src/Customer.tsx:8 | Pelanggan bisa mengira pesanan hilang atau membuat pesanan baru setelah koneksi terputus. | Beri aksi Coba lagi di nota serta state loading/error/empty yang saling eksklusif di daftar. |
| P2 F10 | Beban baca | Tiga request paralel setiap refresh ruang staf termasuk katalog dan agregasi penuh per toko, juga pada tab katalog. GET orders lama dapat mengembalikan semua dokumen. | Kode frontend/src/Staff.tsx:458, backend/order-list.mjs, backend/api.mjs daftar orders. | Biaya query, bandwidth dan waktu tunggu bertambah seiring histori. Ambang beban belum terukur. | Ambil data sesuai tab, batasi endpoint lama setelah inventaris klien dan ukur rencana query sebelum menambah indeks. |
| P2 F11 | Operasi | Health check menguji SELECT 1. Sinkronisasi merchant dan pengiriman push berjalan di proses API. Panggilan jaringan berlangsung selama transaksi DB. | Kode backend/api.mjs:689, backend/maintenance.mjs, backend/push.mjs, backend/midtrans.mjs | DB sehat saat pekerjaan tertunda. Provider lambat dapat menahan koneksi/kunci dan memperpanjang antrean. Besarnya dampak perlu pengukuran. | Ukur umur item tertua, retry terakhir dan durasi lock. Pisahkan pengambilan tugas dari I/O jika pengukuran menunjukkan kebutuhan. |
| P2 F12 | Kesiapan integrasi | Uji QRIS menggunakan provider tiruan; transfer bank demo mensimulasikan konfirmasi. CI tidak menjalankan sandbox merchant atau memeriksa keluaran provider eksternal. | Uji backend/midtrans.test.mjs, frontend/tests/run.mjs, .github/workflows | Merchant salah konfigurasi atau biaya settlement yang tidak sesuai dapat lolos pengujian lokal. | Jalankan transaksi sandbox sampai rekonsiliasi di staging dan tetapkan pemilik pemeriksaan merchant/bank. |
| P3 F13 | Frontend | Chunk JS awal 518,48 kB terkompresi minifier, katalog dan ruang kerja mengimpor banyak komponen melalui entry yang sama. | Uji build; frontend/src/main.tsx | Pengunjung pertama ikut mengunduh kode area terautentikasi. Dampak pada ponsel jaringan lambat belum diukur. | Uji pemisahan rute staf/nota, bandingkan transfer awal dan waktu interaktif pada profil jaringan yang sama. |
| P3 F14 | UI dan navigasi | Saat status bantuan terbuka menghalangi pencairan, penjelasan dapat jatuh ke pesan “Tidak ada nominal yang dapat dicairkan.” Empty state bantuan juga dapat muncul sebelum fetch selesai. | Kode frontend/src/Staff.tsx:33, 549, 568 | Admin dapat salah menyimpulkan saldo nol dan mencari penyebab di laporan lain. | Tampilkan penyebab dari aturan kelayakan yang sama dan beri pintasan ke pengaduan terkait. |

## F. Fitur yang belum tersedia, terbatas, atau belum terverifikasi

- **Berfungsi pada pengujian lokal:** pilihan area dan toko, tarif kg/pcs, checkout, foto katalog, penjadwalan, verifikasi oleh mitra, meja timbang, perubahan nominal, serah terima, riwayat, guard pencairan, pemulihan akun dan pemulihan dump lokal.
- **Alur pengecualian belum lengkap:** pembatalan setelah terbit tagihan, refund kedua setelah koreksi terdahulu, pengembalian setelah pencairan, pencocokan mutasi lintas order, daftar tanggungan selisih yang tetap terbuka setelah serah terima. Saat ini order dapat diserahkan walau ada selisih terbuka. Backend memblokir pencairan pusat, sedangkan operator transfer langsung harus mencari kewajiban tersebut kembali.
- **Cakupan bisnis yang perlu diputuskan:** akun kurir tersendiri, bukti serah terima penerima, komisi platform dan pembebanan biaya merchant. Kurir bernama, waktu serah dan akun staf pencatat sudah tersedia. Untuk pilot kecil, mitra dapat tetap bertanggung jawab atas kurirnya.
- **Integrasi bersyarat:** transaksi Midtrans mengandalkan kunci dan mode merchant. Notifikasi push membutuhkan kunci VAPID, perangkat terdaftar dan sesi aktif. Email membutuhkan SMTP serta alamat pengirim. Keberhasilan push/email ke pengguna akhir belum dibuktikan.
- **Historis dan demo:** penampilan simulasi pembayaran memang ditujukan untuk data demo. Produksi menolak mode demo. Order lama dapat tampil dengan alur pembayaran berbeda dan peristiwa sebelum tabel riwayat tersedia tidak direkonstruksi oleh tampilan.

## G. Rekomendasi arsitektur dan UX

Pertahankan monolit Fastify–PostgreSQL. Biaya perbaikan terendah ada pada satu definisi server untuk tugas berikutnya, petugas yang berhak, alasan terblokir dan kelayakan pencairan. Gunakan definisi itu pada ringkasan, daftar terfilter dan detail. Mulai dari verifikasi transfer dan pencairan. Pertahankan payload lama selama konsumen masih memakai kontrak tersebut.

Untuk keuangan, tambahkan catatan mutasi dan alokasi bertahap. Pesanan tetap menyimpan snapshot barang dan harga. Simpan tanggal, nominal bertanda, rekening sumber/tujuan, identitas eksternal, operator serta order terkait untuk setiap penerimaan, tambahan, refund dan pencairan. Pisahkan waktu transaksi bank dari waktu operator mencatat. Migrasikan histori dengan penanda untuk nilai yang belum dapat direkonstruksi. Hindari mengarang referensi bank bagi data lama.

Pada layar mitra, prioritaskan tugas yang dapat dikerjakan sekarang. Pisahkan menunggu pelanggan dari perlu tindakan mitra. Tampilkan jadwal terdekat dan keterlambatan sebelum statistik. Pertahankan dialog konfirmasi dana masuk, status proses di nota, label WIB, serta navigasi mobile yang sudah diuji. Pada daftar panjang, setiap angka dan pesan kosong harus merujuk ke hasil filter di seluruh data. Pada akun pelanggan, buka tindakan timbang dan tambahan biaya langsung dari nota.

Untuk pemeliharaan, ekstrak logika finansial dari dispatcher setelah aturan disepakati, lalu pertahankan kontrak GET/POST, status HTTP dan kompatibilitas pesanan lama. Konsolidasikan tipe Order di frontend dan predikat transisi yang kini tersalin di domain, UI dan SQL. Tambahkan skrip lint terpisah dan pengujian regresi atas temuan F1–F9 sebelum refactor lanjutan.

## H. Roadmap perbaikan

| Tahap | Urutan kerja dan syarat keluar |
|---|---|
| 1 — Blocker rilis | Tetapkan penanggung jawab dana, matriks akses dan prosedur refund; benahi F1, F5 dan F6. Admin baru dapat masuk di staging dan staf dapat menutup kasus tagihan terlantar secara terkontrol. |
| 2 — Logika dan integritas | Kerjakan F3, F4 dan F8 bersama operator keuangan. Verifikasi rekonsiliasi lintas order, tanggal dan periode; gunakan migrasi berversi yang diuji dengan data lama. |
| 3 — Alur dan UX | Kerjakan F2, F7, F9 dan F14. Uji shift mitra dengan lebih dari satu halaman data, satu kunjungan gagal, transfer tertunda, timbangan ditolak dan satu pengaduan aktif. |
| 4 — Kualitas dan performa | Profilkan F10, F11 dan F13 dengan distribusi transaksi representatif. Ukur p95 API, ukuran respons, lock, backlog dan biaya render. Pecah hanya bagian yang terukur. |
| 5 — QA dan keamanan | Jadikan kriteria bagian I regresi CI. Tambahkan pengujian role terdelegasi, timeout provider, browser kedua, akses keyboard, pembaca layar dan kontras pada alur berbayar. |
| 6 — Kesiapan produksi | Selesaikan F12, dokumentasikan rollback versi aplikasi/skema, buktikan alert dan restore dari salinan di luar host, tetapkan target kehilangan data dan durasi pemulihan dengan pemilik. Peluncuran dana nyata menunggu persetujuan tersendiri. |

## I. Acceptance criteria dan cara uji ulang

Estimasi relatif untuk tim yang memahami repo. Kecil berarti lokal pada satu lapisan, sedang melibatkan API, UI atau migrasi, besar mengubah proses keuangan dan membutuhkan operasi bank.

| ID | Kompleksitas dan trade-off | Kriteria selesai dan uji ulang |
|---|---|---|
| F1 | Sedang. Kedaluwarsa terlalu cepat dapat bertabrakan dengan transfer yang terlambat masuk. | Siapkan invoice manual terbayar, belum terbayar, dilaporkan, serta pembayaran masuk terlambat. Jalankan maintenance dua kali. Hanya kasus memenuhi kebijakan ditutup; transfer terlambat masuk daftar rekonsiliasi satu kali. |
| F2 | Sedang. Cursor dan urutan harus stabil ketika status berubah. | Buat lebih dari 50 pembayaran dan pencairan lintas toko. Simpan satu tugas tertua serta satu kunjungan segera di halaman lama. Klik setiap shortcut; jumlah global, item pertama dan empty state harus cocok dengan hasil SQL yang sama. |
| F3 | Besar. Transfer gabungan memerlukan pemetaan satu mutasi ke beberapa alokasi. | Impor mutasi sama dua kali dan jalankan dua operator pada satu pencairan simulasi. Maksimal satu instruksi transfer efektif, jumlah alokasi tidak melebihi mutasi. Simulasikan timeout sesudah bank menerima instruksi dan cocokkan hasil sebelum retry. |
| F4 | Besar. Penanggung refund dapat berganti setelah pencairan. | Selesaikan selisih timbang lalu ajukan refund sebagian sebelum dan sesudah payout. Catatan lama dapat ditelusuri, saldo merchant dan mitra seimbang, total refund tidak melebihi dana yang diterima. |
| F5 | Kecil–sedang. Pemulihan TOTP harus tetap dapat diaudit. | Pada staging kosong, operator mengikuti runbook, mengaktifkan autentikator, masuk dan merotasi akses. Uji kode kedaluwarsa/pakai ulang dan pemulihan yang disetujui. |
| F6 | Sedang. Redaksi berlebihan dapat menghambat staf bantuan. | Uji matriks yang disepakati untuk admin penuh serta tiap scope pada daftar, detail, laporan, ekspor dan mutasi. Respons hanya memuat data yang diperlukan tugas tersebut. |
| F7 | Sedang. Perubahan makna Diterima berdampak pada pesanan lama. | Bandingkan manual dan Midtrans pada dua metode penyerahan. Satu transfer menunggu verifikasi dihitung tepat sekali sebagai tugas tindakan; kedatangan aktual terlihat terpisah bila dipersyaratkan. |
| F8 | Sedang–besar. Rekonstruksi tanggal mutasi historis bisa memerlukan penandaan manual. | Bayar pada 31 Januari, refund pada 1 Februari. Laporan penjualan tetap dapat ditelusuri per pesanan, laporan kas menampilkan dua pergerakan pada periode masing-masing dan cocok dengan mutasi contoh. |
| F9 | Kecil. Pertahankan draft saat retry. | Gagalkan GET nota dan daftar pertama lalu pulihkan jaringan. Retry menampilkan order asli tanpa membuat pesanan atau tagihan baru. Empty state hanya tampil setelah respons sukses yang benar-benar kosong. |
| F10 | Sedang. Endpoint lama mungkin memiliki klien yang belum bermigrasi. | Uji riwayat besar dan paginasi pada scope admin, mitra, pelanggan. Catat EXPLAIN ANALYZE, p95 dan ukuran respons sebelum/sesudah. Tidak ada request data order pada tab yang hanya memerlukan katalog tanpa alasan operasional. |
| F11 | Sedang. Worker terpisah menambah beban operasi. | Perlambat provider pada integration test. Tugas lain tetap maju, umur tugas tertua memicu alarm sesuai target operator, retry tidak menggandakan hasil finansial. |
| F12 | Sedang. Membutuhkan akses merchant sandbox dan operator bank. | Cocokkan order, charge, nominal bruto, biaya provider, dana diterima, refund dan referensi payout pada staging. Simpan bukti teredaksi serta uji notifikasi terlambat/berulang. |
| F13 | Kecil. Pemecahan berlebihan menambah perjalanan jaringan. | Bandingkan cold load pada jaringan dan perangkat yang sama, lalu buka ruang mitra. Ukuran awal turun dan navigasi berikutnya tetap memenuhi target yang disepakati. |
| F14 | Kecil. Alasan perlu konsisten dengan backend. | Siapkan saldo positif dengan pengaduan terbuka. Admin melihat alasan dan tautan pengaduan. Tunda respons data; UI menampilkan status memuat hingga status bantuan diketahui. |

## J. Final verdict

**Pilot simulasi dapat berjalan. Peluncuran transaksi nyata perlu ditunda.** Tiga pekerjaan terpenting adalah (1) melengkapi rekonsiliasi mutasi serta penyelesaian tagihan dan refund, (2) menyamakan antrean operasional dengan jumlah pekerjaan nyata sebelum pagination, dan (3) membuktikan hak akses dan kesiapan operator di staging melalui login admin, settlement merchant dan pemulihan operasional.

Pertahankan validasi harga di server, persetujuan nominal timbang, perlindungan pemesanan ganda, isolasi toko dan pengujian lintas peran. Sederhanakan tanggung jawab pengguna dengan menampilkan satu tindakan berikut untuk setiap pesanan. Sebelum membuka dana nyata, pemilik bisnis dan operator keuangan perlu menyepakati fee, refund, sumber bukti bank dan pihak yang menanggung koreksi setelah dana ditransfer.

## Pembaruan setelah revisi — mode simulasi

Bagian A–J mencatat hasil audit sebelum perbaikan. Tabel berikut mencatat perubahan yang sudah diperiksa setelah pemilik menetapkan Midtrans Sandbox sebagai satu-satunya jalur pembayaran baru.

| Temuan | Perubahan dan batas verifikasi |
|---|---|
| F1, F3 | Checkout baru hanya menerbitkan tagihan Midtrans Sandbox. Mitra dapat menutup tagihan manual lama setelah pemeriksaan mutasi. Referensi mutasi untuk verifikasi lama bersifat unik per rekening/bank. Uji duplikasi dan penutupan lulus. Pencairan transaksi sandbox menghasilkan referensi simulasi. Transfer sungguhan, kliring dan alokasi mutasi gabungan berada di luar mode simulasi. |
| F2, F7 | Predikat status pembayaran dan pencairan serta toko diterapkan sebelum pagination. Logistik menggunakan jadwal dan sequence sebagai cursor. Perhitungan tugas konfirmasi mengecualikan transfer yang masih perlu verifikasi. Uji 51 pembayaran menemukan tugas tertua di halaman pertama filter verifikasi. |
| F4, F8 | Koreksi menyimpan riwayat selisih sebelumnya, membatasi refund dengan sisa pembayaran pelanggan dan menandai koreksi setelah pencairan. Laporan mendukung tanggal mutasi untuk pembayaran dan penyelesaian selisih. Uji dua refund dan nominal berlebihan lulus. Pengembalian dananya berupa catatan simulasi. |
| F5, F6 | README menjelaskan provisioning TOTP, rotasi dan pemulihan. Endpoint order/laporan/log serta navigasi admin membatasi akses sesuai scope. Uji admin konten ditolak untuk pesanan, laporan dan log. Drill pemulihan oleh operator staging masih belum dijalankan. |
| F9, F14 | Nota memiliki retry awal, daftar pelanggan membedakan memuat/kosong/gagal, dan rincian kelayakan pencairan menjelaskan pengaduan terbuka. |
| F10, F11, F13 | Data antrean diminta pada tab yang memerlukannya, katalog staf dicache satu menit, dan kode ruang staf dipisah. JS utama menjadi sekitar 475 kB minified dari 518 kB. Worker sinkronisasi dan push melakukan I/O provider di luar transaksi pengambilan tugas. Endpoint daftar lama dipertahankan untuk kompatibilitas. Load test multiworker, alarm hosting dan persentil penggunaan nyata masih belum terverifikasi. |
| F12 | Integrasi diuji ke merchant Sandbox dengan pesanan terisolasi Rp7.000 dan Chrome dalam viewport HP. Setelah konfirmasi di simulator Midtrans, backend memvalidasi settlement dan HP menampilkan nota Lunas (simulasi). Pengujian API serta kedua skenario browser juga lulus dengan provider tiruan. Webhook dari dashboard ke staging publik serta uji perangkat HP fisik belum dijalankan. |

Build, pemeriksaan TypeScript, dan tiga pengujian backend lulus. Operasi bank produksi, deployment publik, verifikasi SMTP/push eksternal serta pengukuran aksesibilitas lintas perangkat tetap di luar bukti pengujian ini.
