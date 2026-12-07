import {useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Expand, X, MapPin, Tags, ClipboardCheck} from 'lucide-react';
import {rupiah, type Shop} from './api';

export function OutletFeature({shops, demo}: {shops: Shop[]; demo: boolean}) {
  const outlets = shops.filter(shop => shop.active);
  const [index, setIndex] = useState(0);
  const [weight, setWeight] = useState(3);
  const rates = outlets.flatMap(outlet => outlet.services.filter(service => service.available && service.unit === 'kg').map(service => service.price));
  const lowestRate = rates.length ? Math.min(...rates) : null;
  const dialog = useRef<HTMLDialogElement>(null);
  const current = outlets.length ? index % outlets.length : 0;
  const shop = outlets[current];
  const photo = shop?.photo || '/images/courtyard.webp';
  function next(direction: number) {
    setIndex((current + direction + outlets.length) % outlets.length);
  }
  const controls = outlets.length > 1 && <div className="folio-controls">
    <button type="button" aria-label="Outlet sebelumnya" onClick={() => next(-1)}><ArrowLeft/></button>
    <span>{String(current + 1).padStart(2, '0')} / {String(outlets.length).padStart(2, '0')}</span>
    <button type="button" aria-label="Outlet berikutnya" onClick={() => next(1)}><ArrowRight/></button>
  </div>;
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
      <img src="/images/garment-rail.webp" loading="lazy" width="1350" height="900" alt="Deretan kemeja pada rak pakaian modern"/>
      <div><h2>Pilih toko<br/>laundrymu.</h2>
      <p>Cari berdasarkan area, periksa harga per kilogram atau per potong, lalu serahkan cucian ke toko pilihanmu.</p>
      <a className="cycle-action" href="#toko-jinja">Jelajahi toko <ArrowRight size={16}/></a>
      {shop && <button className="folio-expand" onClick={()=>dialog.current?.showModal()}><Expand size={15}/>Galeri outlet</button>}</div>
    <dialog ref={dialog} className="folio-dialog" aria-label="Galeri outlet laundry" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div className="folio-dialog-inner"><button className="folio-close" aria-label="Tutup galeri" onClick={()=>dialog.current?.close()}><X/></button>
        <img key={photo} src={photo} alt={shop?.name || 'Outlet laundry'}/>
        <div className="folio-dialog-caption"><div><small>{demo?'Outlet demo':'Outlet mitra'} · {shop?.area}</small><h2>{shop?.name}</h2></div>{controls}</div>
        {shop && <a href={'#toko/'+shop.id} onClick={()=>dialog.current?.close()}>Lihat layanan toko →</a>}
      </div>
    </dialog>
  </section></div>;
}
