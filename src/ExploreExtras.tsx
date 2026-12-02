import {Banknote,MapPin,Scale,ShoppingBag,Quote} from 'lucide-react';
export const extraLinks=[['keunggulan','Kenapa Jinja?'],['pembayaran','Pembayaran'],['ulasan','Testimoni']] as const;

export function Benefits(){
 const items=[
  {Icon:MapPin,q:'Ada toko dekat rumah?',a:'Buka peta Surabaya, lalu pilih pin untuk melihat toko dan alamatnya.',to:'toko-jinja'},
  {Icon:Scale,q:'Berapa biaya cucianku?',a:'Bandingkan tarif per kilogram atau per item sebelum memilih mitra.',to:'harga'},
  {Icon:ShoppingBag,q:'Cucianku sudah selesai?',a:'Masukkan nomor pesanan dari akunmu untuk melihat progres terbaru.',to:'lacak'}
 ];
 return <section id="keunggulan" className="explore-info why"><h2>Kenapa pilih Jinja?</h2><div>{items.map(({Icon,q,a,to})=><a href={'#'+to} key={q}><Icon/><span><strong>{q}</strong><small>{a}</small></span></a>)}</div></section>
}
export function PaymentAndReviews(){
 return <><section id="pembayaran" className="explore-info payment"><Banknote aria-hidden="true"/><div><h2>Pembayaran cucian</h2><p>Cek estimasi biaya saat memesan. Untuk cucian kiloan, tinjau total setelah ditimbang. Tanyakan metode pembayaran kepada mitra saat datang ke toko.</p><small>Pembayaran daring dan QRIS belum tersedia di demo Jinja.</small></div></section>
 <section id="ulasan" className="explore-info reviews"><h2>Cerita pelanggan</h2><p>Contoh testimoni untuk pratinjau demo.</p><div>{['Dari peta, aku bisa memilih toko yang searah perjalanan pulang.','Harga selimut per item langsung kelihatan, jadi gampang membandingkan toko.','Setelah pesan, aku bisa cek apakah cucianku sudah diproses.'].map(t=><blockquote key={t}><Quote aria-hidden="true"/><p>{t}</p></blockquote>)}</div></section></>
}
