import {useEffect,useRef} from 'react';
import {ConciergeBell,Menu,X} from 'lucide-react';
import './explore-nav.css';

const shortcuts=[['layanan','Layanan'],['harga','Harga'],['toko-jinja','Toko'],['kemitraan','Kemitraan'],['lacak','Cek status'],['putar','Manfaat kemitraan']];

export function ExploreNav({route,staff,children}:{children:React.ReactNode;route:string;staff:string|undefined}){
 const dialog=useRef<HTMLDialogElement>(null);
 const links=[...shortcuts,[staff?'ruang':'pesanan',staff?'Ruang '+staff:'Pesanan saya'],['faq','Bantuan']];
 return <nav className="resort-nav" aria-label="Menu utama">
  <div className="front-shortcuts"><a href="#layanan">Layanan</a><a href="#harga">Harga</a><a href="#toko-jinja">Toko</a></div>
  <a href="#reservasi" aria-label="Reservasi laundry"><ConciergeBell size={16}/><span>Reservasi</span></a>{children}
  <button className="resort-menu-trigger" aria-label="Buka menu" onClick={()=>dialog.current?.showModal()}><Menu/></button>
  <dialog className="resort-menu" ref={dialog} aria-label="Navigasi JINJA">
   <div className="resort-menu-head"><strong>J I N J A</strong><button aria-label="Tutup menu" onClick={()=>dialog.current?.close()}><X/></button></div>
   <div className="resort-menu-grid">{links.map(([path,label],i)=><a key={path} href={'#'+path} aria-current={route===path?'location':undefined} onClick={()=>dialog.current?.close()}><small>{String(i+1).padStart(2,'0')}</small>{label}</a>)}</div>
  </dialog></nav>
}
const revealTargets = [
  '.hero-copy', '.wash-scene', '.why h2', '.why a', '.garment-gallery li',
  '.pricing h2', '.jp-sheet', '.jp-photo', '.order-guide li', '.order-guide figure',
  '.service-shelf', '.directory .sectionhead', '.shopcard', '.jp-benefits article',
  '.jp-partner', '.reviews blockquote', '.payment', '.spin-stage', '#faq details'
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

