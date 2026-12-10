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
 const questions=[
   ['Di mana saya menyerahkan cucian?', 'Antar sendiri ke toko, atau pilih jemput dan antar kembali jika tersedia di areamu.'],
   ['Bagaimana biaya kiloan dihitung?', 'Jumlah awal merupakan estimasi. Setelah ditimbang, kamu bisa memeriksa perubahan total di Pesanan saya.'],
   ['Bagaimana cara membayar?', 'Untuk QR, pindai dengan kamera HP. Untuk GoPay, lanjutkan ke simulator di tab yang sama. Untuk virtual account, salin nomor VA dan buka simulator bank. VA BCA tersedia mulai Rp10.000.'],
   ['Bagaimana jika cucian saya bermasalah?', 'Siapkan nomor pesanan dan sampaikan kendalanya kepada mitra yang menangani cucianmu.']
 ];
 return <section id="faq" className="explore-info customer-faq"><h2>Pertanyaan umum</h2>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
}
