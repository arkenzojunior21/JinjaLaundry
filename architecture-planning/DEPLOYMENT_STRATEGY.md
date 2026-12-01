# Strategi deployment

**Usulan:** kembangkan dan ukur UI di localhost, lalu gunakan satu preview statis saat tim perlu memeriksa hasil di perangkat lain. Jalur ini memungkinkan biaya hosting awal mendekati nol untuk prototipe. Biaya tenaga pengembangan, aset, domain, serta layanan produksi bergantung pada kebutuhan yang disetujui.

| Pertimbangan | A · Localhost first | B · Free hosting first |
| --- | --- | --- |
| Kecepatan iterasi | Ubah CSS, jalankan uji, dan ulangi tanpa menunggu build jarak jauh. | Reviewer segera memperoleh URL, tetapi setiap publikasi bergantung pada jaringan dan kuota. |
| Pembandingan visual | Versi browser, font, waktu simulasi dan fixture dapat dikunci. | Memudahkan cek perangkat fisik. OS perangkat dan cache CDN bisa menghasilkan perbedaan visual. |
| Rute dan asset path | Dev server dapat menyamarkan masalah deep link. Periksa juga build produksi lokal. | Refresh rute langsung, base path, MIME font, cache, dan HTTPS bisa diperiksa lebih awal. |
| Backend dan data | Fixture cukup untuk milestone pertama. Database lokal dapat ditambahkan ketika diperlukan. | API, database, dan storage memiliki kuota dan siklus hidup terpisah. Cold start dapat mengganggu uji alur. |
| Akses dan biaya awal | Menggunakan mesin yang tersedia. Tim jarak jauh membutuhkan preview untuk review bersama. | Subdomain gratis memudahkan berbagi. Pastikan konten, izin aset dan ruang lingkup publikasi sesuai tujuan preview. |

## Kandidat platform dan batas yang relevan

| Layanan | Penggunaan yang masuk akal | Batas yang berdampak pada keputusan |
| --- | --- | --- |
| Cloudflare Pages Free | Preview berkas statis hasil build Vite | 500 build per bulan, satu build serentak, maksimum 25 MiB per aset. Functions memakai kuota Workers tersendiri. [Batas Pages](https://developers.cloudflare.com/pages/platform/limits/) |
| Render Free Web Service | Percobaan API Node jika integrasi server kelak dibutuhkan | Layanan tidur setelah 15 menit tanpa trafik. Filesystem bersifat sementara. Database Render Postgres gratis berakhir setelah 30 hari. [Batas Render Free](https://render.com/docs/free) |
| Supabase Free | Percobaan PostgreSQL dan penyimpanan berkas terpisah | 500 MB database, 1 GB file storage, 5 GB egress, dan jeda proyek setelah satu minggu tidak aktif. Evaluasi kuota dan pemulihan sebelum menyimpan data operasional. [Paket Supabase](https://supabase.com/pricing) |

Angka di atas diperiksa pada 1 Desember 2026 dan perlu dicek ulang ketika memilih paket. Static hosting menyajikan hasil build. API Laravel memerlukan runtime PHP, sedangkan API Node dan operasi dinamis Next.js memerlukan runtime yang kompatibel. Aset publik yang disetujui dapat ikut dalam build awal. Jika kelak ada unggahan pengguna, penyimpanan objek dan aturan akses perlu dianggarkan terpisah.

## Jalur rilis yang diusulkan

1. Sesudah persetujuan stack, uji frontend lokal dengan data sintetis. Bedakan hasil uji dev server dan build produksi. [Panduan deployment Vite](https://vite.dev/guide/static-deploy)
2. Ketika dibutuhkan preview, publikasikan artefak frontend yang sudah diperiksa. Simpan bukti REA di luar direktori yang diterbitkan. Uji enam URL langsung, refresh, anchor, font, gambar, dan state wizard. Atur fallback khusus rute aplikasi agar berkas gambar yang hilang tetap menghasilkan 404.
3. Bandingkan screenshot pada ukuran REA dan cek satu perangkat fisik yang tersedia. Simpan identitas build yang direview agar dapat diterbitkan kembali bila terjadi regresi.
4. Tentukan hosting produksi setelah diketahui kebutuhan waktu aktif, volume media, ukuran data, backup serta anggaran. Pilihan provider dan izin publikasi tetap terbuka. [Roadmap](IMPLEMENTATION_ROADMAP.md)
