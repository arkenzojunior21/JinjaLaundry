import {BankLogos} from './Banks';
import {Banknote,MapPin,Scale,ShoppingBag,Quote} from 'lucide-react';
export const extraLinks=[['keunggulan','Kenapa Jinja?'],['pembayaran','Pembayaran'],['ulasan','Testimoni'],['faq','Pertanyaan umum']] as const;

export function Benefits({onMap}:{onMap:()=>void}){
 const items=[
  {Icon:MapPin,q:'Cari toko di peta',a:'Buka peta Surabaya, lalu pilih pin untuk melihat toko dan alamatnya.',to:'toko-jinja'},
  {Icon:Scale,q:'Bandingkan tarif',a:'Bandingkan tarif per kilogram atau per item sebelum memilih mitra.',to:'harga'},
  {Icon:ShoppingBag,q:'Lacak cucian',a:'Masukkan nomor pesanan dari akunmu untuk melihat progres terbaru.',to:'lacak'}
 ];
 return <section id="keunggulan" className="booking-links"><h2>Sebelum memesan</h2><div>{items.map(({Icon,q,a,to})=><a href={'#'+to} key={q} onClick={to==='toko-jinja'?onMap:undefined}><Icon/><span><strong>{q}</strong><small>{a}</small></span></a>)}</div></section>
}
export function PaymentAndReviews({demo}:{demo:boolean}){
 return <><section id="pembayaran" className="explore-info payment"><Banknote aria-hidden="true"/><div><h2>Pembayaran cucian</h2><p>Cek estimasi biaya saat memesan. Untuk cucian kiloan, tinjau total setelah ditimbang. Pilih metode bayar saat checkout.</p><BankLogos/><small>Bayar lewat bank atau QRIS yang disediakan toko. Status pembayaran dapat dilihat di Pesanan saya.</small></div></section>
 {demo&&<section id="ulasan" className="explore-info reviews"><h2>Cerita pelanggan JINJA</h2><p>Contoh ulasan untuk demo marketplace.</p><div>
 {[
   ['Ayu','Gubeng','Dari peta, aku bisa memilih toko yang searah perjalanan pulang.'],
   ['Dimas','Sukolilo','Harga per kilogram sudah terlihat sebelum aku memesan.'],
   ['Nisa','Rungkut','Untuk selimut, aku tinggal lihat tarif satuan di toko pilihanku.'],
   ['Raka','Tegalsari','Aku buka Pesanan saya untuk melihat apakah cucian sudah selesai.']
 ].map(([name,area,story])=><blockquote key={name}><span className="rating" aria-label="5 dari 5 bintang">★★★★★</span><p>{story}</p><div className="review-person"><i aria-hidden="true">{name[0]}</i><span><strong>{name}</strong><small>{area}, Surabaya</small></span></div></blockquote>)}</div></section>}</>
}
export function FAQ(){
 const questions=[
   ['Di mana saya menyerahkan cucian?', 'Bawa cucian ke alamat toko yang dipilih saat memesan. Alamat dan jam buka ada di detail toko.'],
   ['Bagaimana biaya kiloan dihitung?', 'Jumlah awal merupakan estimasi. Setelah ditimbang, kamu bisa memeriksa perubahan total di Pesanan saya.'],
   ['Bagaimana cara membayar?', 'Pilih rekening atau QRIS toko saat checkout. QRIS JINJA diperiksa otomatis. Untuk rekening atau QRIS statis toko, laporkan pembayaran agar mitra memeriksa dana masuk.'],
   ['Bagaimana jika cucian saya bermasalah?', 'Siapkan nomor pesanan dan sampaikan kendalanya kepada mitra yang menangani cucianmu.']
 ];
 return <section id="faq" className="explore-info customer-faq"><h2>Pertanyaan umum</h2>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
}
