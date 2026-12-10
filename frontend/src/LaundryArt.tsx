import {ArrowDownRight, ArrowUpRight, Monitor, Store} from 'lucide-react';

export function OrderGuide(){
 return <section className="handoff-guide" aria-labelledby="handoff-title">
   <header>
     <h2 id="handoff-title">Pesan di web.<br/><em>Pilih cara serah terima.</em></h2>
     <a href="#reservasi">Pesan Laundry <ArrowDownRight size={20}/></a>
   </header>
   <div className="handoff-paper">
     <details open><summary><Monitor aria-hidden="true"/><span>Saat memesan</span></summary>
       <p>Pilih antar sendiri atau jemput dan antar. Untuk penjemputan, pilih area agar terlihat toko yang melayaninya. Periksa biaya cucian dan ongkir sebelum memesan.</p>
       <a href="#harga">Periksa tarif toko <ArrowUpRight size={15}/></a>
     </details>
     <details open><summary><Store aria-hidden="true"/><span>Saat menyerahkan cucian</span></summary>
       <p>Bawa cucian ke toko atau tunggu konfirmasi jadwal jemput. Toko akan menimbang cucian kiloan. Jika biayanya berubah, periksa selisihnya di nota sebelum menyetujui total baru.</p>
       <a href="#lacak">Lacak pesanan <ArrowUpRight size={15}/></a>
     </details>
   </div>
 </section>
}
