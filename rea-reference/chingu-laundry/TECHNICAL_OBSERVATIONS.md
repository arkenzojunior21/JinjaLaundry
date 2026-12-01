# Observasi teknis

Respons HTTP beranda memuat rel API WordPress. Resource browser menunjukkan path tema chingu-premium, jQuery, Elementor, ElementsKit, Swiper, dan Joinchat. Halaman harga, katalog dan form berada di beranda yang sama. Perubahan visual harga dan validasi form teramati di Chromium; implementasi server, API internal, persistence dan payload handoff tidak diperiksa.

REA memakai browser Chromium 158.0.8127.37 dengan profil temporer. Skenario pertama membuka anchor langsung. Skenario berikutnya menjalankan klik navbar. Chromium/CDP tambahan dipakai untuk PNG, computed style, perubahan DOM serta kontrol pointer dan input. Tidak ada pengukuran backend. [Bukti REA](evidence/rea-bundle.json) · [Bukti Chromium](evidence/browser.json)


Skenario REA tambahan menguji klik harga pada kontrol yang terlihat. Tab kategori duplikat di DOM menyebabkan selector awal ambigu. Selector terarah kemudian menyelesaikan rangkaian. [Bukti REA Harga](evidence/rea-pricing.json)
