import {ClothesRail} from './ClothesRail';
import {useState} from 'react';
import {ArrowRight, MapPin, Tags, ClipboardCheck} from 'lucide-react';
import {rupiah, type Shop} from './api';

export function OutletFeature({shops}: {shops: Shop[]}) {
  const outlets = shops.filter(shop => shop.active);
  const [weight, setWeight] = useState(3);
  const rates = outlets.flatMap(outlet => outlet.services.filter(service => service.available && service.unit === 'kg').map(service => service.price));
  const lowestRate = rates.length ? Math.min(...rates) : null;
  return <div className="laundry-front">
    <section className="cycle-cover">
      <img src="/images/wash-cycle.webp" alt="Tiga pintu mesin cuci dengan pakaian berwarna di dalam drum" width="1500" height="500" fetchPriority="high"/>
      <h1>Laundry di Surabaya</h1>
      <p>Temukan mitra untuk cucian sehari-hari.</p>
      <a className="cycle-action" href="#cerita-jinja">Coba estimasi cucian <ArrowRight size={16}/></a>
    </section>
    <section id="cerita-jinja" className="fold-story">
      <div className="fold-intro">
        <div className="fold-question"><h2>Berapa isi keranjangmu?</h2><p>Geser berat cucian untuk mencoba tarif kiloan mitra Surabaya.</p></div>
        <img style={{transform:`translateY(${2-weight}px) rotate(${(weight-3)*0.5}deg)`}} src="/images/folded-laundry.webp" alt="Tumpukan pakaian bersih yang sudah dilipat" width="900" height="900"/>
        <div className="fold-estimate">
          <label htmlFor="laundry-weight">Berat cucian <strong>{weight} kg</strong></label>
          <input id="laundry-weight" type="range" min="1" max="10" value={weight} aria-valuetext={weight+' kilogram'} onChange={event=>setWeight(Number(event.target.value))}/>
          <span>Estimasi mulai dari</span>
          <output htmlFor="laundry-weight">{lowestRate === null ? 'Tarif belum tersedia' : rupiah(lowestRate * weight)}</output>
          <a href="#harga">Lihat rincian tarif <ArrowRight size={16}/></a>
        </div>
      </div>
      <nav className="fold-links" aria-label="Panduan pelanggan">
        <a href="#toko-jinja"><MapPin/>Temukan toko</a>
        <a href="#harga"><Tags/>Bandingkan tarif</a>
        <a href="#lacak"><ClipboardCheck/>Lacak cucian</a>
      </nav>
    </section>
    <section className="garment-band">
      <div><h2>Pilih toko laundrymu.</h2>
        <p>Temukan mitra di Surabaya atau pilih layanan lewat gantungan di bawah.</p>
        <a className="cycle-action" href="#toko-jinja">Jelajahi toko <ArrowRight size={16}/></a>
      </div>
      <ClothesRail/>
    </section></div>;
}
