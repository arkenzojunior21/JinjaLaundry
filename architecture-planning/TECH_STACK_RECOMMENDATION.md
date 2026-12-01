# Usulan stack teknologi

**Keputusan yang diminta:** pertimbangkan React + TypeScript + Vite, React Router, dan CSS Modules dengan token CSS global untuk tahap UI. Mulai di localhost dengan data contoh yang bisa ditelusuri ke bukti REA. Pilih runtime server dan database ketika kebutuhan transaksi disetujui.

## Dasar keputusan

**Fakta REA.** Enam rute telah dibuka. Beranda memiliki 13 section utama dan bukti visual paling lengkap. Lima rute lainnya terutama memiliki bukti tampilan awal. Dari 47 screenshot dan pengukuran pada lima viewport, perubahan grid, tipografi, dan lebar form dapat diuji. Terdapat 57 URL gambar, termasuk aset yang dimensi atau hak pakainya belum terkonfirmasi. WordPress, tema khusus, dan resource Elementor terlihat di situs sumber. Kontrak API, database, dan persistensi pesanan tidak teramati. [Analisis](../rea-reference/chingu-laundry/WEBSITE_ANALYSIS.md) · [Inventaris aset](../rea-reference/chingu-laundry/ASSET_INVENTORY.md) · [Observasi teknis](../rea-reference/chingu-laundry/TECHNICAL_OBSERVATIONS.md)

**Asumsi perencanaan.** Milestone pertama dinilai melalui tampilan dan perilaku publik. Kebutuhan SEO per halaman, alur editorial, anggaran produksi, keahlian PHP/TypeScript tim, dan jumlah pengguna serentak masih terbuka. Jika HTML terindeks dan metadata sosial berbeda per artikel menjadi syarat peluncuran pertama, pilihan Next.js dengan halaman prarender perlu ditinjau kembali sebelum implementasi.

## Perbandingan frontend

Skor 1–5 adalah penilaian kesesuaian untuk milestone ini. Angka 5 berarti sedikit pekerjaan tambahan, 3 berarti ada konfigurasi atau pekerjaan integrasi yang berarti. Kolom biaya menilai beban pengembangan dan operasi awal. Semua kandidat dinilai dengan akses ke aset dan CSS yang sama.

| Kriteria | React + Vite | Next.js App Router | HTML multipage + CSS + TypeScript |
| --- | ---: | ---: | ---: |
| Kendali visual 1:1 | 5 | 5 | 5 |
| Komponen kompleks dan pemakaian ulang | 5 | 5 | 3 |
| Responsivitas pada lima viewport | 5 | 5 | 5 |
| State harga, keranjang, wizard | 5 | 5 | 3 |
| Integrasi backend | 4 | 5 | 3 |
| Kemudahan pemeliharaan | 5 | 4 | 3 |
| Perluasan menjadi aplikasi operasional | 5 | 5 | 3 |
| Biaya pengembangan dan deployment awal | 5 | 4 | 4 |
| Hosting gratis untuk tahap statis | 5 | 5 | 5 |

React + Vite unggul untuk loop pengukuran CSS dan state lokal dengan satu hasil build statis. Konsekuensinya, tim mengatur routing dan fallback host, serta perlu strategi tersendiri bila HTML awal per rute wajib tersedia. Next.js memberikan routing dan prarender per rute. Static export cocok untuk enam halaman yang diketahui, sedangkan operasi server per permintaan membutuhkan runtime tersendiri. HTML multipage paling sederhana untuk direct link dan konten statis, tetapi sinkronisasi editor layanan, validasi, dan modal di dua halaman menambah pekerjaan manual. [Build statis Vite](https://vite.dev/guide/static-deploy) · [Static export Next.js](https://nextjs.org/docs/app/guides/static-exports)

## Styling

| Alternatif | Kecocokan dengan bukti visual | Konsekuensi pemeliharaan |
| --- | --- | --- |
| **CSS Modules + variabel global** | Nilai pecahan, bayangan keras, grid dan breakpoint dapat ditulis persis. Selector lokal membatasi perubahan pada komponen. | Satu sumber token global. Variasi antarsection tetap eksplisit. |
| Tailwind CSS | Utility dan nilai arbitrer dapat merepresentasikan angka yang sama. | Efisien bagi tim yang sudah menggunakannya. Banyak nilai khusus dan penyesuaian reset perlu diaudit terhadap form, tombol dan heading. |
| Vanilla CSS global | Kontrol penuh atas cascade, media query dan layout. | Dependensi minimal. Perubahan selector tombol atau input global dapat memengaruhi wizard dan halaman lain. Perlu disiplin penamaan. |

Pilih Modules karena kartu, tab dan input memiliki ukuran serupa tetapi perilaku dan dekorasi berbeda. Gunakan custom properties untuk nilai yang terukur, misalnya tinta #10343A, teal #14939E, dan kuning #FFD84D. Ukur aksen ungu dan sumber font sebelum menilainya dalam pembandingan piksel. [Sistem desain REA](../rea-reference/chingu-laundry/DESIGN_SYSTEM.md)

## Backend dan database

| Kandidat | Kapan menguntungkan | Biaya atau batasan |
| --- | --- | --- |
| **Fixture lokal untuk UI** | Mengulang filter harga, pencarian outlet dan wizard secara deterministik. | Menguji UI hingga pratinjau. Harga tak teramati, hasil cek status, dan efek pengiriman tetap berstatus belum diketahui. |
| Node.js + TypeScript, API terpisah | Kandidat awal bila web publik dan klien internal perlu membaca data yang sama. Tim dapat memakai bahasa yang sama untuk kontrak dan pengujian. | Perlu memilih framework HTTP, validasi server, migrasi, auth, serta mengoperasikan runtime. |
| Laravel | Layak diprioritaskan bila tim PHP atau infrastruktur PHP sudah tersedia. Validasi, migrasi, transaksi dan otorisasi memiliki konvensi yang matang. | Kontrak PHP–TypeScript perlu dijaga. Paket hosting harus mendukung versi PHP dan kebutuhan proses yang dipilih. |
| Next.js Route Handlers | Cocok bila frontend juga memilih Next.js dan endpoint diperlukan oleh aplikasi itu. | API tulis memerlukan runtime aktif. Memakai Next.js semata untuk API menambah framework kedua pada frontend Vite. |
| **PostgreSQL** | Kandidat ketika pesanan atau data lintas pengguna harus disimpan konsisten. Mendukung relasi, constraint, dan transaksi. | Perlu layanan persisten, koneksi, migrasi dan pemulihan. Kuota gratis cocok untuk percobaan terbatas. |
| MySQL / MariaDB | Sama-sama layak untuk data relasional. Utamakan bila sudah tersedia bersama tim atau hosting PHP. | Pilih satu engine dan versi untuk pengujian migrasi. Portabilitas antarengine perlu diuji. |
| SQLite | Mudah untuk prototipe lokal dengan satu proses dan satu berkas. | Volume persisten dan pola penulisan serentak perlu diperiksa sebelum dipakai lintas instance. |

Backend dan database memiliki pengaruh langsung pada konsistensi data, namun hampir tidak memengaruhi grid atau tipografi. Untuk tahap publik, anggaran lebih tepat dialokasikan pada kualitas aset, pengukuran state, serta uji visual. Autentikasi publik belum memiliki dasar kebutuhan dalam bukti REA. Lihat [batas komponen dan data](SYSTEM_ARCHITECTURE.md), [biaya dan hosting](DEPLOYMENT_STRATEGY.md), serta [kriteria penerimaan](IMPLEMENTATION_ROADMAP.md).
