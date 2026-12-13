// Konten bantuan beranda. Ubah teks di daftar pertanyaan jika yang direvisi hanya penjelasannya.
import {ReviewList} from './Reviews';
import {PaymentLogo} from './Banks';
export const extraLinks=[['keunggulan','Kiloan atau satuan?'],['pembayaran','Pembayaran'],['ulasan','Ulasan pelanggan'],['faq','Pertanyaan umum']] as const;

export function LaundryGuide(){
 return <section id="keunggulan" className="laundry-unit-guide" aria-labelledby="unit-guide-title">
   <h2 id="unit-guide-title">Kiloan atau satuan?</h2>
   <div className="unit-options">
     <article><img src="/images/service-fold.webp" alt="" loading="lazy"/><div><h3>Kiloan</h3><p>Untuk setumpuk pakaian harian. Isi perkiraan berat dalam kg. Toko menimbang cucian saat diterima.</p></div></article>
     <article><img src="/images/service-quilt.webp" alt="" loading="lazy"/><div><h3>Satuan</h3><p>Untuk barang seperti selimut. Isi jumlah potong. Biayanya mengikuti tarif per barang di toko pilihanmu.</p></div></article>
   </div>
 </section>
}
// Pisahkan panduan metode pembayaran dari transaksi yang sebenarnya dilakukan di nota.
export function PaymentAndReviews(){
 return <><section id="pembayaran" className="payment-guide"><div className="payment-inner">
   <header><h2>Pembayaran cucian</h2><p>Pilih QR, GoPay, atau virtual account saat checkout. Semua pembayaran disimulasikan melalui Midtrans Sandbox. Status pembayaran dan nota ada di <a href="#pesanan">Pesanan saya</a>.</p></header>
   <dl className="payment-methods">
   <div><dt>Pindai QR</dt><dd><PaymentLogo method="QRIS"/></dd></div>
   <div><dt>Dompet digital</dt><dd><PaymentLogo method="GoPay"/></dd></div><div><dt>Virtual account</dt><dd><PaymentLogo method="BNI"/> <PaymentLogo method="BCA"/> <PaymentLogo method="BRI"/></dd></div><div><dt>Mandiri Bill</dt><dd><PaymentLogo method="Mandiri"/></dd></div></dl>
 </div></section>
 <ReviewList/></>;
}
export function FAQ(){
 // Setiap pasangan pertanyaan dan jawaban menghasilkan satu bagian yang bisa dibuka pengguna.
 const questions=[
   ['Bagaimana cara memesan laundry?', 'Pilih toko, lalu tentukan apakah cucian akan dijemput atau kamu antar sendiri. Masukkan perkiraan berat untuk kiloan atau jumlah barang untuk satuan. Periksa identitas dan rincian biaya sebelum mengirim pesanan.'],
   ['Apakah toko bisa menjemput cucian saya?', 'Cari toko dengan pilihan antar-jemput. Pilih area dan jadwal yang tersedia, lalu isi alamat lengkap. Ongkir yang tertera sudah termasuk pengantaran kembali.'],
   ['Kenapa biaya kiloan bisa berubah?', 'Harga awal dihitung dari perkiraan berat. Misalnya, dengan tarif Rp7.000/kg, estimasi 2 kg adalah Rp14.000. Jika hasil timbang 3 kg, biayanya menjadi Rp21.000 sebelum ongkir. Periksa dan setujui perubahan di Pesanan saya sebelum cucian diproses.'],
   ['Bagaimana cara membayar?', 'Buka nota pesanan dan pilih metode pembayaran. Untuk QRIS, pindai kode QR. Untuk GoPay, ikuti petunjuk di layar. Untuk virtual account, salin nomor rekening yang muncul. Pilihan BCA tersedia mulai Rp10.000.'],
   ['Di mana saya bisa melihat status cucian?', 'Buka Pesanan saya dan pilih nomor pesananmu. Di sana kamu bisa melihat perkembangan cucian hingga siap diambil atau diantar.'],
   ['Bagaimana jika ada barang yang tertinggal atau rusak?', 'Siapkan nomor pesanan dan catat barang yang bermasalah. Hubungi toko yang mengerjakan cucianmu agar mereka bisa memeriksanya.']
 ];
 return <section id="faq" className="explore-info customer-faq"><h2>Pertanyaan umum</h2>
   <div>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
 </section>
}
