import {ArrowUpRight,ClipboardCheck,MapPin,ReceiptText,Shirt,Store,Wallet} from 'lucide-react';

import {useRef} from 'react';
import {rupiah,type Shop} from './api';

export function HubHome({shops}:{shops:Shop[]}){
 const outlets=shops.filter(shop=>shop.active);
 const rail=useRef<HTMLDivElement>(null);
 function slide(direction:number){
   const list=rail.current;
   if(list)list.scrollBy({left:direction*(list.firstElementChild?.clientWidth||list.clientWidth),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <div className="hub-home">
   <section className="hub-banner"><div><h1>Cucian rapi,<br/><em>dekat rumah.</em></h1><p>Temukan toko laundry di Surabaya dan cek tarif sebelum memesan.</p></div></section>
   <nav className="hub-actions" aria-label="Layanan pelanggan">
     <a href="#toko-jinja"><MapPin/><span>Cari outlet laundry</span></a>
     <a href="#harga"><Wallet/><span>Bandingkan tarif</span></a>
     <a href="#lacak"><ClipboardCheck/><span>Lacak cucian</span></a>
   </nav>
   <section className="hub-services"><h2>Layanan kami</h2><div>
     <a href="#layanan"><img src="/images/shop-2.webp" alt="" loading="lazy"/><span>Laundry pelanggan <ArrowUpRight/></span></a>
     <a href="#toko-jinja"><img src="/images/laundry-floor.webp" alt="" loading="lazy"/><span>Outlet Surabaya <ArrowUpRight/></span></a>
     <a href="#kemitraan"><img src="/images/shop-8.webp" alt="" loading="lazy"/><span>Kemitraan toko <ArrowUpRight/></span></a>
   </div></section>
   {outlets.length>0&&<section className="hub-outlets"><header><h2>Outlet di Surabaya</h2><div><button onClick={()=>slide(-1)} aria-label="Outlet sebelumnya">←</button><button onClick={()=>slide(1)} aria-label="Outlet berikutnya">→</button></div></header>
   <div ref={rail} className="hub-rail">{outlets.map(shop=><a key={shop.id} href={'#toko/'+shop.id}><img src={shop.photo} alt="" loading="lazy"/><strong>{shop.name}</strong><small>{shop.area}</small></a>)}</div></section>}
   {outlets.some(s=>s.services.some(v=>v.available&&v.unit==='kg'))&&<section className="home-rates">
     <div><h2>Tarif kiloan di Surabaya</h2><p>Bandingkan layanan termurah per kilogram di tiap outlet.</p><a href="#harga">Lihat semua tarif <ArrowUpRight size={16}/></a></div>
     <table><caption>Tarif awal per outlet</caption><thead><tr><th>Outlet</th><th>Estimasi</th><th>Per kg</th></tr></thead><tbody>
       {outlets.flatMap(shop=>{
         const service=shop.services.filter(item=>item.available&&item.unit==='kg').sort((a,b)=>a.price-b.price)[0];
         return service?[{shop,service}]:[];
       }).sort((a,b)=>a.service.price-b.service.price).slice(0,3).map(({shop,service})=><tr key={shop.id}><th><a href={'#toko/'+shop.id}>{shop.name}</a></th><td>{service.eta}</td><td>{rupiah(service.price)}</td></tr>)}
     </tbody></table>
   </section>}
 </div>;
}

export function HubFooter(){
 return <footer className="hub-footer"><div className="hub-footer-inner">
   <section><h2>JINJA Laundry</h2><a href="#toko-jinja"><MapPin/> Outlet Surabaya</a><a href="#kemitraan"><Store/> Untuk mitra laundry</a></section>
   <section><h2>Pusat pelanggan</h2><a href="#lacak"><ReceiptText/> Lacak pesanan</a><a href="#faq"><Shirt/> Bantuan laundry</a></section>
   <section className="footer-reserve"><h2>Reservasi laundry</h2><a href="#reservasi">Pilih toko <ArrowUpRight/></a></section>
   <div className="hub-legal"><small>© {new Date().getFullYear()} JINJA Laundry</small><a href="#ketentuan">Ketentuan pemesanan</a></div>
 </div></footer>;
}
