# Peta reservasi

Detail cucian → Identitas → Cek dan kirim → WhatsApp.

1. Detail meminta outlet, satu atau lebih baris layanan, dan preferensi seluruh cucian. Editor Kiloan dan Satuan menampilkan field berbeda. Skenario menambah Cuci Kering Lipat Reguler, 2 kantong, 5 kg, serta proses pisah per kantong. Ringkasan keranjang berubah menjadi 1 layanan · 2 kantong.
2. Identitas meminta nama, alamat, WhatsApp, tanggal, dan jam. Tombol Lanjut dengan form kosong menghasilkan pesan validasi. Form diuji memakai nilai sintetis lokal.
3. Pratinjau menampilkan data yang diisikan, persetujuan, peringatan, dan CTA Kirim lewat WhatsApp. Saat pengujian malam, hasil menunjukkan peringatan di luar jam penjemputan. Uji berhenti di pratinjau. URL handoff dan pengiriman pesan belum tervalidasi.

Tautan /syarat-ketentuan/ ada di DOM. Tombol Syarat & Ketentuan pada pratinjau membuka dialog dengan aksi × dan Saya mengerti. [Tangkapan modal](../screenshots/desktop/1440-modal.png). [Bukti wizard](../evidence/interactions-dom.json)

