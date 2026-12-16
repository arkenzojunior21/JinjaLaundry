import {motionPaused,observeMotion,setMotionPaused} from './motion';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {House,LogOut,ConciergeBell,Store,Handshake,PackageSearch,ClipboardList,LayoutDashboard,CircleHelp,Settings} from 'lucide-react';
import './explore-nav.css';

// Pintasan utama selalu terlihat. moreLinks menampung tujuan yang dibuka lewat menu tambahan.
const shortcuts = [
 {path:'toko-jinja',label:'Toko',icon:Store},
];
const moreLinks = [
 {path:'lacak',label:'Cek status',icon:PackageSearch},
 {path:'kemitraan',label:'Kemitraan',icon:Handshake},
];

const sectionSelector = [...shortcuts,...moreLinks,{path:'reservasi'},{path:'faq'}]
 .map(link=>'#'+link.path).join(',');

function useVisibleSection(enabled:boolean) {
 const [section,setSection]=useState('');
 useEffect(()=>{
   if(!enabled)return;
   const main=document.querySelector('main');
   if(!main)return;
   const sections=Array.from(main.querySelectorAll<HTMLElement>(sectionSelector));
   const header=document.querySelector('header.topbar');
   let frame=0;
   function measure(){
     frame=0;
     const line=(header?.getBoundingClientRect().bottom ?? 64)+24;
     let current='';
     for(const element of sections){
       if(element.getBoundingClientRect().top>line)break;
       current=element.id;
     }
     setSection(current);
   }
   function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
   measure();
   // Ukur ulang posisi bagian ketika ukuran gambar atau isi halaman berubah setelah dimuat.
   const observer=new ResizeObserver(schedule);
   observer.observe(main);
   sections.forEach(element=>observer.observe(element));
   window.addEventListener('scroll',schedule,{passive:true});
   window.addEventListener('resize',schedule);
   return ()=>{
     observer.disconnect();
     window.removeEventListener('scroll',schedule);
     window.removeEventListener('resize',schedule);
     cancelAnimationFrame(frame);
   };
 },[enabled]);
 return section;
}

// Pertahankan ambang yang sama dengan mobile.css agar tombol Keluar berpindah ke menu tepat waktu.
const compactNav = window.matchMedia('(max-width: 700px)');
function subscribeNavSize(update:()=>void){
 compactNav.addEventListener('change',update);
 return ()=>compactNav.removeEventListener('change',update);
}

export function ExploreNav({route,trackSections,staff,children,onLogout}:{onLogout?:()=>Promise<void>;trackSections:boolean;children:React.ReactNode;route:string;staff:string|undefined}){
 const compact=useSyncExternalStore(subscribeNavSize,()=>compactNav.matches);
 const visibleSection=useVisibleSection(trackSections);
 const active=trackSections?visibleSection:route;
 const [open,setOpen]=useState(false);
 const paused=useSyncExternalStore(observeMotion,motionPaused);
 const systemReduced=useSyncExternalStore(observeMotion,()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const menu=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   if(!open)return;
   const dismiss=(event:PointerEvent)=>{
     // Tutup menu hanya untuk interaksi di luarnya agar pengguna tetap bisa menekan tautan di dalam.
     if(!menu.current?.contains(event.target as Node))setOpen(false);
   };
   function dismissOnPageGesture(event:WheelEvent|TouchEvent){
     if(menu.current?.contains(event.target as Node))return;
     if(event instanceof WheelEvent && (event.ctrlKey||!event.deltaY))return;
     if(menu.current?.contains(document.activeElement))trigger.current?.focus({preventScroll:true});
     setOpen(false);
   }
   document.addEventListener('pointerdown',dismiss);
   window.addEventListener('wheel',dismissOnPageGesture,{passive:true,capture:true});
   window.addEventListener('touchmove',dismissOnPageGesture,{passive:true,capture:true});
   return ()=>{
     document.removeEventListener('pointerdown',dismiss);
     window.removeEventListener('wheel',dismissOnPageGesture,true);
     window.removeEventListener('touchmove',dismissOnPageGesture,true);
   };
 },[open]);
 const links=[...moreLinks,
   ...(onLogout?[{path:'pengaturan',label:'Pengaturan',icon:Settings}]:[]),
   ...(!staff?[{path:'pesanan',label:'Pesanan saya',icon:ClipboardList}]:[]),
   {path:'faq',label:'Bantuan',icon:CircleHelp},
 ];
 return <nav className="resort-nav" aria-label="Menu utama">
  {/* Tautan Beranda memakai hash kosong. Toko dan Pesan menuju id bagian masing-masing. */}
  <div className="front-shortcuts">
    <a className="nav-action" aria-label="Beranda" href="#" title="Beranda"><House aria-hidden="true"/><span>Beranda</span></a>
    {shortcuts.map(({path,label,icon:Icon})=>
    <a className="nav-action" aria-label={label} key={path} href={'#'+path} aria-current={active===path?'location':undefined}><Icon aria-hidden="true"/><span>{label}</span></a>
  )}</div>
  {staff?<a className="nav-action" href="#ruang" aria-current={route==='ruang'?'page':undefined} aria-label={'Ruang '+staff}><LayoutDashboard aria-hidden="true"/><span>Ruang {staff}</span></a>:<a className="nav-action" href="#reservasi" aria-label="Pesan Laundry" aria-current={active==='reservasi'?'location':undefined}><ConciergeBell aria-hidden="true"/><span className="nav-book-long">Pesan Laundry</span><span className="nav-book-short">Pesan</span></a>}{children}
  {onLogout&&!compact&&<button className="account nav-action" aria-label="Keluar dari akun" onClick={onLogout}><LogOut aria-hidden="true"/><span>Keluar</span></button>}
  <div className="nav-disclosure" ref={menu}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false)}}
    onKeyDown={event=>{if(open && event.key==='Escape'){setOpen(false);trigger.current?.focus()}}}>
    <button ref={trigger} className="resort-menu-trigger nav-action" aria-expanded={open} aria-controls="jinja-nav-links" aria-label={open?'Tutup menu':'Buka menu'} onClick={()=>setOpen(value=>!value)}><svg className="nav-toggle-lines" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true"><path d="M3 5h18"/><path d="M3 12h18"/><path d="M3 19h18"/></svg></button>
    <div id="jinja-nav-links" className="resort-menu-grid" hidden={!open} inert={!open}>
      {links.map(({path,label,icon:Icon})=><a key={path} href={'#'+path} aria-current={active===path?'location':undefined} onClick={()=>setOpen(false)}><Icon aria-hidden="true"/>{label}</a>)}
      {onLogout&&compact&&<button className="menu-logout" aria-label="Keluar dari akun" onClick={()=>{setOpen(false);void onLogout()}}><LogOut size={18} aria-hidden="true"/>Keluar</button>}
      <button type="button" className="menu-motion" role="switch" aria-checked={!paused} aria-disabled={systemReduced} onClick={()=>{if(!systemReduced)setMotionPaused(!paused)}}>
        {systemReduced?'Animasi · mengikuti perangkat':'Animasi'}<span aria-hidden="true"/>
      </button>
    </div>
  </div></nav>
}
// Batasi animasi saat menggulir ke elemen yang cocok dengan selector berikut.
const revealTargets = [
  '.washer-cycle', '.cycle-cover h1', '.about-print', '.about-copy > *',
  '.fold-question > *', '.laundry-pile', '.fold-estimate', '.fold-links a',
  '.rail-item', '.outlet-rack > div > *',
  '.hero-copy', '.wash-scene', '.care-index li',
  '.pricing h2', '.jp-sheet', '.jp-photo', '.order-guide li', '.order-guide figure',
  '.unit-options article', '.handoff-guide header', '.handoff-paper', '.service-shelf', '.directory .sectionhead', '.shopcard', '.jp-benefits article',
  '.jp-partner', '.review-track', '.payment', '.spin-stage', '#faq details',
  '.explore-info h2', '.review-controls', '.booking-sheet', '.booking-steps', '.unit-options h2'
].join(',');

export function useExploreReveal(active:boolean, ready:boolean){
 useEffect(()=>{
   const main = document.querySelector('main');
   if(!active || !ready || !main || !window.IntersectionObserver) return;

   const animations = new Map<Element, Animation>();
   const shown = new WeakSet<Element>();
   const observer = new IntersectionObserver(entries=>{
     const groupDelays = new Map<Element, number>();
     const pageEntering=main.getAnimations().some(animation=>animation.id==='jinja-page-entry');
     for(const {target,isIntersecting,intersectionRatio,boundingClientRect} of entries){
       // Keluarkan elemen dari daftar yang sudah tampil saat meninggalkan layar agar animasinya bisa berulang.
       if(!isIntersecting){
         shown.delete(target);
         animations.get(target)?.cancel();
         animations.delete(target);
         continue;
       }
       if(intersectionRatio<.12 || shown.has(target)) continue;
       shown.add(target);
       if(pageEntering || motionPaused() || animations.has(target) || target.matches(':focus-within')) continue;
       const group = target.parentElement;
       const position = group ? groupDelays.get(group) ?? 0 : 0;
       if(group) groupDelays.set(group, position + 1);
       const animation = target.animate([
         {opacity:.25, translate:boundingClientRect.top<80?'0 -16px':'0 16px',scale:'.985'},
         {opacity:1, translate:'0 0',scale:'1'}
       ],{duration:430,delay:Math.min(position,3)*45,fill:'backwards',easing:'cubic-bezier(.2,.75,.2,1)'});
       animations.set(target, animation);
       animation.onfinish = ()=>animations.delete(target);
     }
   },{threshold:[0,.12],rootMargin:'-64px 0px 0px'});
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
   const unsubscribe=observeMotion(stop);
   return ()=>{
     observer.disconnect(); changes.disconnect(); stop();
     unsubscribe();
   };
 },[active,ready]);
}

