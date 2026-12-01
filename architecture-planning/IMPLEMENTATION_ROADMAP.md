# Roadmap setelah persetujuan

Usulan ini mengurutkan pekerjaan berdasarkan ketergantungan bukti. Perkiraan hari kerja menunggu cakupan aset, pengalaman tim, dan kedalaman validasi lima rute pendukung.

| Tahap | Hasil yang dituju | Bukti penerimaan |
| --- | --- | --- |
| 0 · Keputusan | Pengguna memilih stack UI, pendekatan localhost dan tingkat kesetiaan yang diharapkan. | Catatan persetujuan mencatat penggunaan aset yang diizinkan dan apakah SEO/prarender wajib pada rilis pertama. |
| 1 · Baseline | Petakan enam rute, 13 section utama, state, token, dan 47 screenshot ke daftar uji. | Tiap entri memiliki sumber, viewport, area tangkapan, status aset dan kekurangan bukti. Lima rute tambahan dinilai sebatas bukti yang tersedia. |
| 2 · Layout dan aset | Tata halaman publik, navigasi, tipografi dan grid dari bukti. | Pada 1440 dan 1366 px grid layanan enam kolom, pada 768 px empat, pada 390 dan 375 px dua. Judul layanan membungkus pada 375 px. Verifikasi pula lebar form 682, 682, 717, 343, dan 328 px secara berurutan. |
| 3 · Interaksi | Filter harga dan outlet, keranjang, validasi tiap langkah, pratinjau, menu mobile, dan modal. | Uji komponen memeriksa pesan dan fokus. Uji alur browser memakai data sintetis, mereproduksi kasus di bawah, serta membuka enam rute lewat URL langsung. |
| 4 · Pemeriksaan lintas layar | Diff screenshot, overlay dan pemeriksaan manual atas tiap selisih. | Laporkan perbedaan geometri, wrapping, warna, font, crop, dan state secara terpisah. Screenshot yang kurang, placeholder dan state yang belum diuji dicatat sebagai terbuka. |
| 5 · Preview bersama | Build yang telah ditinjau dapat dibuka oleh reviewer setelah publikasi disetujui. | Ulangi smoke test rute, anchor, gambar dan wizard pada host. Catat penyimpangan perangkat fisik jika tersedia. |
| 6 · Keputusan sistem | Tinjau kebutuhan bisnis yang telah dirumuskan. | Pilih runtime, kebutuhan persistensi, autentikasi serta ruang lingkup admin/kasir berdasarkan alur dan aktor yang telah disetujui. |

## Uji pembeda yang disarankan

- **Harga.** Vitest untuk lookup harga dan status ketersediaan. React Testing Library untuk urutan pemilihan. Pastikan Bandung → Bekasi mengubah sampel Rp5.000/kg menjadi Rp6.000/kg dan Bandung/Premium/Quick menunjukkan ketidaktersediaan yang teramati. [Peta harga](../rea-reference/chingu-laundry/interaction-maps/pricing.md)
- **Reservasi.** Playwright menjalankan langkah kosong, penambahan kiloan dua kantong, identitas kosong, identitas sintetis, pratinjau dan dialog syarat. Periksa ringkasan yang sama setelah kembali ke langkah sebelumnya. Pengiriman aktual melalui WhatsApp memerlukan spesifikasi tersendiri. [Peta reservasi](../rea-reference/chingu-laundry/interaction-maps/reservation.md)
- **Outlet dan navigasi.** Uji Bekasi menghasilkan dua outlet dan pencarian nihil menampilkan state kosong. Periksa klik, hash, posisi scroll dan aria-expanded secara terpisah untuk kasus menu dan reservasi dengan hasil REA ambigu. [Peta navigasi](../rea-reference/chingu-laundry/interaction-maps/navigation.md)
- **Visual.** Cocokkan ukuran viewport dan DPR 1, OS/browser, font yang selesai dimuat, posisi scroll, keadaan menu, dan waktu untuk pesan jam layanan. Bedakan screenshot section dari screenshot viewport. Bandingkan dengan referensi REA pada iterasi pertama, lalu simpan baseline build yang disetujui untuk regresi berikutnya. Sepakati toleransi setelah melihat diff antialiasing pada lingkungan yang sama. [Spesifikasi responsif](../rea-reference/chingu-laundry/RESPONSIVE_SPECIFICATION.md) · [Visual comparisons Playwright](https://playwright.dev/docs/test-snapshots)

**Batas penerimaan.** Lima sampel viewport membuktikan perilaku pada ukuran tersebut. Untuk klaim kesetiaan di antara sampel, ukur transisi breakpoint dan variasi komponen yang belum tercatat. Hak pakai aset, font aktual, geolokasi, peralihan bahasa dan handoff akhir tetap merupakan pertanyaan terpisah dari pilihan framework. [Indeks screenshot](../rea-reference/chingu-laundry/screenshots/README.md)
