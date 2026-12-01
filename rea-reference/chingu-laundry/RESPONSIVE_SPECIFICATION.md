# Responsivitas

| Viewport CSS | Header/menu | Kolom layanan | H1 hero | Lebar form | Lebar dokumen | Bukti |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 1440 × 1000 | Nav | 6 | 72px | 682 px | 1425 px | [top](screenshots/desktop/1440-top.png) · [layanan](screenshots/desktop/1440-layanan.png) · [harga](screenshots/desktop/1440-harga.png) · [pesan](screenshots/desktop/1440-pesan.png) · [outlet](screenshots/desktop/1440-outlet.png) |
| 1366 × 900 | Nav | 6 | 72px | 682 px | 1351 px | [top](screenshots/desktop/1366-top.png) · [layanan](screenshots/desktop/1366-layanan.png) · [harga](screenshots/desktop/1366-harga.png) · [pesan](screenshots/desktop/1366-pesan.png) · [outlet](screenshots/desktop/1366-outlet.png) |
| 768 × 1024 | Menu | 4 | 43.008px | 717 px | 753 px | [top](screenshots/tablet/768-top.png) · [layanan](screenshots/tablet/768-layanan.png) · [harga](screenshots/tablet/768-harga.png) · [pesan](screenshots/tablet/768-pesan.png) · [outlet](screenshots/tablet/768-outlet.png) |
| 390 × 844 | Menu | 2 | 40px | 343 px | 375 px | [top](screenshots/mobile/390-top.png) · [layanan](screenshots/mobile/390-layanan.png) · [harga](screenshots/mobile/390-harga.png) · [pesan](screenshots/mobile/390-pesan.png) · [outlet](screenshots/mobile/390-outlet.png) |
| 375 × 812 | Menu | 2 | 40px | 328 px | 360 px | [top](screenshots/mobile/375-top.png) · [layanan](screenshots/mobile/375-layanan.png) · [harga](screenshots/mobile/375-harga.png) · [pesan](screenshots/mobile/375-pesan.png) · [outlet](screenshots/mobile/375-outlet.png) |

Tidak terdeteksi overflow dokumen pada state baseline. Pengukuran Chromium menyisakan 15 px untuk scrollbar vertikal. Pada 375 px, H2 layanan terbungkus dua baris, dibanding satu baris pada 390 px. Ilustrasi layanan tetap 112 × 112 px. Input outlet melebar ke 343 dan 328 px pada dua ukuran ponsel. Harga, reservasi, dan outlet bertambah tinggi pada ukuran sempit. Tinggi dan grid detail tersedia dalam browser.json.

Media query 1020, 860, 600, dan 440 px ditambah aturan plugin terlihat di stylesheet yang dapat dibaca. Hubungan setiap query dengan komponen tertentu belum diverifikasi pada batas persis. Pengujian memakai ukuran viewport Chromium desktop dengan DPR 1. PNG dapat 15 px lebih sempit dari viewport karena perekaman mengecualikan scrollbar. Perangkat fisik, swipe, dan perilaku Safari belum diukur.

[Menu 390 px](screenshots/mobile/390-menu.png) · [Bukti numerik](evidence/browser.json)
