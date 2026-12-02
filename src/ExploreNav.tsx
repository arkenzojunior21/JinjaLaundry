import {useEffect,useRef,useState} from 'react';
import {Menu,X} from 'lucide-react';
import './explore-nav.css';

const shortcuts=[['layanan','Layanan'],['harga','Harga'],['toko-jinja','Toko'],['kemitraan','Kemitraan'],['lacak','Cek status'],['artikel','Artikel']];

export function ExploreNav({route,staff,children}:{children:React.ReactNode;route:string;staff:string|undefined}){
 const [expanded,setExpanded]=useState(false);
 const nav=useRef<HTMLElement>(null);
 const toggle=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const dismiss=(e:PointerEvent)=>{if(!nav.current?.contains(e.target as Node))setExpanded(false)};
  document.addEventListener('pointerdown',dismiss);
  return ()=>document.removeEventListener('pointerdown',dismiss);
 },[]);
 return <nav className="explore-nav" ref={nav} aria-label="Menu utama" onKeyDown={e=>{if(e.key==='Escape'){setExpanded(false);toggle.current?.focus()}}}>
 <button className="nav-toggle" ref={toggle} aria-controls="jinja-links" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?<X size={18}/>:<Menu size={18}/>} Menu</button>
 <div id="jinja-links" className="nav-links" data-open={expanded} onClick={()=>setExpanded(false)}>
 {shortcuts.map(([path,label])=><a key={path} href={'#'+path} aria-current={route===path?'location':undefined}>{label}</a>)}
 <a href={staff?'#ruang':'#pesanan'}>{staff?'Ruang '+staff:'Pesanan saya'}</a><a href="#reservasi" className="book-link" aria-current={route==='reservasi'?'location':undefined}>Reservasi</a></div>{children}</nav>
}

const revealTargets = [
  '.hero-copy', '.wash-scene', '.why h2', '.why a', '.garment-gallery li',
  '.pricing h2', '.jp-sheet', '.jp-photo', '.order-guide li', '.order-guide figure',
  '.service-shelf', '.directory .sectionhead', '.shopcard', '.jp-benefits article',
  '.jp-partner', '.reviews blockquote', '.payment', '#artikel', '#faq details'
].join(',');

export function useExploreReveal(active:boolean, ready:boolean){
 useEffect(()=>{
   const main = document.querySelector('main');
   if(!active || !ready || !main || !window.IntersectionObserver) return;
   const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
   const animations = new Map<Element, Animation>();
   const observer = new IntersectionObserver(entries=>{
     for(const {target,isIntersecting} of entries){
       if(!isIntersecting || motion.matches || animations.has(target)) continue;
       const animation = target.animate([
         {opacity:0.15, translate:'0 24px', scale:'0.98'},
         {opacity:1, translate:'0 0', scale:'1'}
       ],{duration:560,easing:'cubic-bezier(.18,.72,.25,1)'});
       animations.set(target, animation);
       animation.onfinish = ()=>animations.delete(target);
     }
   },{rootMargin:'0px 0px -4% 0px'});
   const observe = (node:Element)=>{
     if(node.matches(revealTargets)) observer.observe(node);
     node.querySelectorAll(revealTargets).forEach(el=>observer.observe(el));
   };
   observe(main);
   const changes = new MutationObserver(records=>{
     for(const record of records) for(const node of record.addedNodes){
       if(node instanceof Element) observe(node);
     }
   });
   changes.observe(main,{childList:true,subtree:true});
   const stop = ()=>{
     animations.forEach(animation=>animation.cancel());
     animations.clear();
   };
   motion.addEventListener('change',stop);
   return ()=>{
     observer.disconnect(); changes.disconnect(); stop();
     motion.removeEventListener('change',stop);
   };
 },[active,ready]);
}

export function LaundryArticles(){
 return <section className="explore-info" id="artikel"><h2>Artikel cucian</h2>
 <details><summary>Memilih layanan kiloan atau satuan</summary><p>Untuk cucian harian, bandingkan tarif per kilogram. Untuk selimut atau barang tertentu, periksa tarif per item di katalog toko. Lihat juga estimasi pengerjaannya sebelum memesan.</p></details>
 <details><summary>Membaca estimasi setelah cucian ditimbang</summary><p>Berat saat memesan adalah perkiraan. Setelah mitra menimbang cucian, buka Pesanan saya untuk melihat berat aktual dan meninjau perubahan total.</p></details></section>
}
