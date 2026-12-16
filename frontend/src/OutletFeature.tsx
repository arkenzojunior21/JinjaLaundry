import {ClothesRail} from './ClothesRail';
import {WasherCycle} from './WasherCycle';
import {useState,useSyncExternalStore} from 'react';
import {motionPaused,observeMotion} from './motion';
import {ArrowRight} from 'lucide-react';
import {rupiah, type Shop} from './api';

// Bagian pembuka beranda menggabungkan animasi mesin, informasi toko, dan estimasi cucian.
function catalogSummary(shops:Shop[]) {
  const outlets = shops.filter(shop => shop.active);
  const rates = outlets.flatMap(outlet => outlet.services.filter(service => service.available && service.unit === 'kg').map(service => service.price));
  // Harga awal harus mengikuti katalog saat ini. Uji juga kondisi ketika tidak ada layanan kiloan.
  const lowestRate = rates.length ? Math.min(...rates) : null;
  return {count:outlets.length,lowestRate};
}

export function OutletFeature({shops}:{shops:Shop[]}) {
  const {count,lowestRate}=catalogSummary(shops);
  return <div className="laundry-front directory-intro">
    <section className="cycle-cover">
      <WasherCycle/>
      <div className="intro-copy"><h1>Laundry di Surabaya</h1>
      <div className="mobile-discovery">
        <p>{count} toko aktif{lowestRate!==null&&<> · Mulai {rupiah(lowestRate)}/kg</>}</p>
        <a href="#toko-jinja">Cari toko laundry <ArrowRight size={18} aria-hidden="true"/></a>
      </div>
      </div>
    </section></div>;
}

export function OutletStory({shops}:{shops:Shop[]}) {
  const {lowestRate}=catalogSummary(shops);
  const [expanded,setExpanded]=useState(false);
  const [weight, setWeight] = useState(7);
  const paused = useSyncExternalStore(observeMotion,motionPaused);
  return <div className="laundry-front">
    <section className="jinja-about" aria-labelledby="about-title">
      <div className="about-print">
        <img src={paused ? '/images/mitra-lokal-statis.webp' : '/images/di-tangan-mitra-lokal.webp'} width="864" height="576" loading="lazy"
          alt="Kisah pelanggan dan mitra laundry JINJA di Surabaya."/>
      </div>
      <div className="about-copy">
        <h2 id="about-title">Tentang JINJA</h2>
        <p>Bandingkan harga dan waktu pengerjaan di toko laundry sekitarmu. Antar sendiri atau pilih layanan antar-jemput.</p>
        <button className="about-toggle" aria-expanded={expanded} aria-controls="about-more" onClick={()=>setExpanded(!expanded)}>{expanded?'Tampilkan lebih sedikit':'Selengkapnya'} <span aria-hidden="true">{expanded?'−':'+'}</span></button>
        <div id="about-more" className={expanded?'expanded':''}>
        <p>Untuk pakaian sehari-hari, kamu bisa memilih layanan kiloan. Untuk barang seperti selimut, cek layanan satuan di toko pilihanmu. Setelah memesan, bawa cucian langsung ke toko atau pilih antar-jemput jika alamatmu masuk area layanan mitra.</p>
        <p>Lewat Pesanan saya, kamu bisa melihat perkembangan cucian hingga siap diambil atau diantar pulang. Kalau hasil timbang mengubah total biaya, kamu bisa memeriksa rinciannya dan menyetujui perubahan itu sebelum cucian diproses.</p>
        </div>
        <a className="about-estimate" href="#cerita-jinja">Coba estimasi cucian <ArrowRight size={18}/></a>
      </div>
    </section>
    <section id="cerita-jinja" className="fold-story">
      <div className="fold-intro">
        <div className="fold-question"><h2>Berapa berat cucianmu?</h2><p>Geser berat cucian untuk mencoba tarif kiloan mitra Surabaya.</p></div>
        <figure className="laundry-pile" aria-label={`Ilustrasi tumpukan cucian untuk ${weight} kilogram`}>
          {Array.from({length:weight},(_,index)=><img key={index} alt="" src={`/images/fold-layer-${index%4}.webp`}
            style={{bottom:`${5+index*7.3}%`,left:`${5+[0,1.4,-.6,1][index%4]}%`}}/>)}
        </figure>
        <div className="fold-estimate">
          <label htmlFor="laundry-weight">Berat cucian <strong>{weight} kg</strong></label>
          <input id="laundry-weight" type="range" min="1" max="10" value={weight} aria-valuetext={weight+' kilogram'} onChange={event=>setWeight(Number(event.target.value))}/>
          <span>Estimasi mulai dari</span>
          <output htmlFor="laundry-weight">{lowestRate === null ? 'Tarif belum tersedia' : rupiah(lowestRate * weight)}</output>
          <a href="#reservasi">Pesan Laundry <ArrowRight size={16}/></a>
        </div>
      </div>
    </section>
    <section className="outlet-rack">
      <ClothesRail/>
      <div><h2>Pilih toko laundrymu.</h2>
        <p>Cari toko di areamu dan bandingkan tarif per kilo atau per potong.</p>
        <a className="cycle-action" href="#toko-jinja">Jelajahi toko <ArrowRight size={16}/></a>
      </div>

    </section></div>;
}
