import {useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Expand, X} from 'lucide-react';
import type {Shop} from './api';

export function OutletFeature({shops, demo}: {shops: Shop[]; demo: boolean}) {
  const outlets = shops.filter(shop => shop.active);
  const [index, setIndex] = useState(0);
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
  return <><section className="resort-hero" aria-label="Laundry Surabaya">
    <img className="resort-cover" src="/images/courtyard.webp" alt="Studio laundry modern dengan mesin baja nirkarat" fetchPriority="high"/>
    <div className="resort-title"><h1>Rawat <span>pakaian</span> Anda</h1><a href="#cerita-jinja">Jelajahi Jinja</a></div>
  </section>
  <section id="cerita-jinja" className="resort-story"><span aria-hidden="true">J.</span><h2>Perawatan pakaian sehari-hari, bersama mitra laundry di lingkungan Anda.</h2></section>
  <section className="resort-editorial">
    <img src="/images/pressing.webp" alt="Perawatan jaket dengan steamer" loading="lazy"/>
    <div><small>Perawatan pakaian</small><h2>Dari tangan mitra.</h2><p>Pilih toko di Surabaya, bandingkan tarif kiloan dan satuan, lalu ikuti perjalanan cucian Anda.</p>
    <a href="#toko-jinja">Temukan toko →</a>
    {shop && <button className="folio-expand" onClick={()=>dialog.current?.showModal()}><Expand size={16}/>Galeri outlet</button>}</div>
    <dialog ref={dialog} className="folio-dialog" aria-label="Galeri outlet laundry" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div className="folio-dialog-inner"><button className="folio-close" aria-label="Tutup galeri" onClick={()=>dialog.current?.close()}><X/></button>
        <img key={photo} src={photo} alt={shop?.name || 'Outlet laundry'}/>
        <div className="folio-dialog-caption"><div><small>{demo?'Outlet demo':'Outlet mitra'} · {shop?.area}</small><h2>{shop?.name}</h2></div>{controls}</div>
        {shop && <a href={'#toko/'+shop.id} onClick={()=>dialog.current?.close()}>Lihat layanan toko →</a>}
      </div>
    </dialog>
  </section></>;
}
