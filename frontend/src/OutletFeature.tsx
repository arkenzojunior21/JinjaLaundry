import {useRef, useState} from 'react';
import {ArrowDownRight, ArrowLeft, ArrowRight, Expand, X} from 'lucide-react';
import type {Shop} from './api';

export function OutletFeature({shops, demo}: {shops: Shop[]; demo: boolean}) {
  const outlets = shops.filter(shop => shop.active);
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = outlets.length ? index % outlets.length : 0;
  const shop = outlets[current];
  const photo = shop?.photo || '/images/hero.webp';
  function next(direction: number) {
    setIndex((current + direction + outlets.length) % outlets.length);
  }
  const controls = outlets.length > 1 && <div className="folio-controls">
    <button type="button" aria-label="Outlet sebelumnya" onClick={() => next(-1)}><ArrowLeft/></button>
    <span>{String(current + 1).padStart(2, '0')} / {String(outlets.length).padStart(2, '0')}</span>
    <button type="button" aria-label="Outlet berikutnya" onClick={() => next(1)}><ArrowRight/></button>
  </div>;
  return <section className="outlet-feature" aria-label="Laundry Surabaya">
    <img key={photo} className="folio-cover" src={photo} alt="" fetchPriority="high"/>
    <div className="folio-copy">
      <span className="folio-kicker">Jinja Laundry <i/> Surabaya</span>
      <h1>Perawatan<br/><em>pakaian Anda.</em></h1>
      <p>Temukan laundry di sekitar Anda. Pilih layanan, bandingkan tarif, dan pantau pesanan dalam satu tempat.</p>
      <div className="folio-links"><a href="#toko-jinja">Jelajahi toko <ArrowDownRight size={18}/></a><a href="#reservasi">Reservasi laundry</a></div>
    </div>
    {shop && <div className="folio-caption"><button className="folio-expand" onClick={() => dialog.current?.showModal()}><Expand size={16}/><span>{shop.name} · {shop.area}</span></button>{controls}</div>}
    <dialog ref={dialog} className="folio-dialog" aria-label="Galeri outlet laundry" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div className="folio-dialog-inner"><button className="folio-close" aria-label="Tutup galeri" onClick={()=>dialog.current?.close()}><X/></button>
        <img key={photo} src={photo} alt={shop?.name || 'Outlet laundry'}/>
        <div className="folio-dialog-caption"><div><small>{demo?'Outlet demo':'Outlet mitra'} · {shop?.area}</small><h2>{shop?.name}</h2></div>{controls}</div>
        {shop && <a href={'#toko/'+shop.id} onClick={()=>dialog.current?.close()}>Lihat layanan toko →</a>}
      </div>
    </dialog>
  </section>;
}
