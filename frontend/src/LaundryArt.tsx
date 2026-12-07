import {ArrowDownRight, ArrowUpRight, Monitor, Store} from 'lucide-react';

export function OrderGuide(){
 return <section className="handoff-guide" aria-labelledby="handoff-title">
   <header>
     <h2 id="handoff-title">Pesan di web.<br/><em>Serahkan di toko.</em></h2>
     <a href="#reservasi">Mulai reservasi <ArrowDownRight size={20}/></a>
   </header>
   <div className="handoff-paper">
     <details open><summary><Monitor aria-hidden="true"/><span>Sebelum berangkat</span></summary>
       <p>Pilih toko dan layanan. Untuk kiloan, masukkan perkiraan berat. Untuk satuan, masukkan jumlah potong. Periksa rincian sebelum mengonfirmasi pesanan.</p>
       <a href="#harga">Periksa tarif toko <ArrowUpRight size={15}/></a>
     </details>
     <details open><summary><Store aria-hidden="true"/><span>Saat menyerahkan cucian</span></summary>
       <p>Bawa cucian ke toko yang kamu pilih. Mitra akan menimbang cucian kiloan. Jika totalnya berubah, kamu bisa memeriksa dan menyetujuinya di Pesanan saya.</p>
       <a href="#lacak">Lacak pesanan <ArrowUpRight size={15}/></a>
     </details>
   </div>
 </section>
}
