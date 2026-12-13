import {ArrowDownRight, Monitor, Store} from 'lucide-react';

// Panduan visual cara menyerahkan cucian. Sesuaikan teks di sini jika kebijakan penjemputan berubah.
export function OrderGuide(){
 return <section className="handoff-guide" aria-labelledby="handoff-title">
   <header>
     <h2 id="handoff-title">Pesan di web.<br/><em>Pilih cara serah terima.</em></h2>
     <a href="#reservasi">Pesan Laundry <ArrowDownRight size={20}/></a>
   </header>
   <div className="handoff-paper">
     <details open><summary><Monitor aria-hidden="true"/><span>Saat memesan</span></summary>
       <p>Pilih antar sendiri atau jemput dan antar. Untuk penjemputan, pilih area agar terlihat toko yang melayaninya. Periksa biaya cucian dan ongkir sebelum memesan.</p>
     </details>
     <details open><summary><Store aria-hidden="true"/><span>Saat menyerahkan cucian</span></summary>
       <p>Bawa cucian ke toko atau tunggu konfirmasi jadwal jemput. Toko akan menimbang cucian kiloan. Jika biayanya berubah, periksa selisihnya di nota sebelum menyetujui total baru.</p>
     </details>
   </div>
 </section>
}
