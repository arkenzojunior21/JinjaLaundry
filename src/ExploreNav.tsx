import {useEffect,useRef,useState} from 'react';
import {Menu,X} from 'lucide-react';
import './explore-nav.css';

const shortcuts=[['layanan','Layanan'],['harga','Harga'],['toko-jinja','Toko'],['kemitraan','Kemitraan'],['lacak','Cek status'],['artikel','Artikel'],['reservasi','Reservasi']];

export function ExploreNav({route,staff}:{route:string;staff:string|undefined}){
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
 {shortcuts.map(([path,label])=><a key={path} className={path==='reservasi'?'book-link':''} href={'#'+path} aria-current={route===path?'location':undefined}>{label}</a>)}
 <a href={staff?'#ruang':'#pesanan'}>{staff?'Ruang '+staff:'Pesanan saya'}</a></div></nav>
}

export function useExploreReveal(active:boolean,ready:boolean,count:number){
 useEffect(()=>{
 if(!active||!ready||!('IntersectionObserver' in window))return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const animations=new Map<Element,Animation>();
 const observer=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  animations.get(target)?.cancel();animations.delete(target);
  if(isIntersecting&&!reduced.matches){
   const anim=target.animate([{opacity:.15,transform:'translateY(22px) scale(.985)'},{opacity:1,transform:'none'}],{duration:440,easing:'cubic-bezier(.2,.75,.25,1)'});
   animations.set(target,anim);
  }
 }
 },{threshold:0});
 document.querySelectorAll('.discovery .service-shelf,.directory .sectionhead,.shopcard,.howto article,.explore-sections > *,#artikel').forEach(el=>observer.observe(el));
 return ()=>{observer.disconnect();animations.forEach(anim=>anim.cancel())};
 },[active,ready,count]);
}

export function LaundryArticles(){
 return <section className="explore-info" id="artikel"><h2>Artikel cucian</h2>
 <details><summary>Memilih layanan kiloan atau satuan</summary><p>Untuk cucian harian, bandingkan tarif per kilogram. Untuk selimut atau barang tertentu, periksa tarif per item di katalog toko. Lihat juga estimasi pengerjaannya sebelum memesan.</p></details>
 <details><summary>Membaca estimasi setelah cucian ditimbang</summary><p>Berat saat memesan adalah perkiraan. Setelah mitra menimbang cucian, buka Pesanan saya untuk melihat berat aktual dan meninjau perubahan total.</p></details></section>
}
