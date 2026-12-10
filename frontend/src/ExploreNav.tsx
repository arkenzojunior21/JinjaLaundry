import {motionPaused,observeMotion,setMotionPaused} from './motion';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {House,ConciergeBell,Shirt,Tag,Store,Handshake,PackageSearch,ChartLine,ClipboardList,LayoutDashboard,CircleHelp} from 'lucide-react';
import './explore-nav.css';

const shortcuts = [
 {path:'toko-jinja',label:'Toko',icon:Store},
 {path:'layanan',label:'Layanan',icon:Shirt},
 {path:'harga',label:'Harga',icon:Tag},
];
const moreLinks = [
 {path:'lacak',label:'Cek status',icon:PackageSearch},
 {path:'kemitraan',label:'Kemitraan',icon:Handshake},
 {path:'putar',label:'Manfaat kemitraan',icon:ChartLine},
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
     const line=(header?.getBoundingClientRect().bottom ?? 64)+8;
     let current='';
     for(const element of sections){
       if(element.getBoundingClientRect().top>line)break;
       current=element.id;
     }
     setSection(current);
   }
   function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
   measure();
   const observer=new ResizeObserver(schedule);
   observer.observe(main);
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

export function ExploreNav({route,trackSections,staff,children}:{trackSections:boolean;children:React.ReactNode;route:string;staff:string|undefined}){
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
 const links=[...shortcuts,...moreLinks,
   {path:staff?'ruang':'pesanan',label:staff?'Ruang '+staff:'Pesanan saya',icon:staff?LayoutDashboard:ClipboardList},
   {path:'faq',label:'Bantuan',icon:CircleHelp},
 ];
 return <nav className="resort-nav" aria-label="Menu utama">
  <a className="nav-action" href="#" aria-label="Home" aria-current={!active?"page":undefined}><House aria-hidden="true"/><span>Home</span></a>
  <div className="front-shortcuts">{shortcuts.map(({path,label,icon:Icon})=>
    <a className="nav-action" key={path} href={'#'+path} aria-current={active===path?'location':undefined}><Icon aria-hidden="true"/><span>{label}</span></a>
  )}</div>
  <a className="nav-action" href="#reservasi" aria-label="Pesan Laundry" aria-current={active==='reservasi'?'location':undefined}><ConciergeBell aria-hidden="true"/><span className="nav-book-long">Pesan Laundry</span><span className="nav-book-short">Pesan</span></a>{children}
  <div className="nav-disclosure" ref={menu}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false)}}
    onKeyDown={event=>{if(open && event.key==='Escape'){setOpen(false);trigger.current?.focus()}}}>
    <button ref={trigger} className="resort-menu-trigger nav-action" aria-expanded={open} aria-controls="jinja-nav-links" aria-label={open?'Tutup menu':'Buka menu'} onClick={()=>setOpen(value=>!value)}><svg className="nav-toggle-lines" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true"><path d="M3 5h18"/><path d="M3 12h18"/><path d="M3 19h18"/></svg></button>
    <div id="jinja-nav-links" className="resort-menu-grid" hidden={!open} inert={!open}>
      {links.map(({path,label,icon:Icon})=><a key={path} href={'#'+path} aria-current={active===path?'location':undefined} onClick={()=>setOpen(false)}><Icon aria-hidden="true"/>{label}</a>)}
      <button type="button" className="menu-motion" role="switch" aria-checked={!paused} aria-disabled={systemReduced} onClick={()=>{if(!systemReduced)setMotionPaused(!paused)}}>
        {systemReduced?'Animasi · mengikuti perangkat':'Animasi'}<span aria-hidden="true"/>
      </button>
    </div>
  </div></nav>
}
const revealTargets = [
  '.hero-copy', '.wash-scene', '.care-index li',
  '.pricing h2', '.jp-sheet', '.jp-photo', '.order-guide li', '.order-guide figure',
  '.unit-options article', '.handoff-guide header', '.handoff-paper', '.service-shelf', '.directory .sectionhead', '.shopcard', '.jp-benefits article',
  '.jp-partner', '.reviews blockquote', '.payment', '.spin-stage', '#faq details'
].join(',');

export function useExploreReveal(active:boolean, ready:boolean){
 useEffect(()=>{
   const main = document.querySelector('main');
   if(!active || !ready || !main || !window.IntersectionObserver) return;

   const animations = new Map<Element, Animation>();
   const observer = new IntersectionObserver(entries=>{
     let cards=0;
     for(const {target,isIntersecting} of entries){
       if(!isIntersecting || motionPaused() || animations.has(target)) continue;
       observer.unobserve(target);
       const animation = target.animate([
         {opacity:0.55, translate:'0 12px', scale:'1'},
         {opacity:1, translate:'0 0', scale:'1'}
       ],{duration:330,delay:target.matches('.shopcard,.unit-options article')?Math.min(cards++,3)*55:0,fill:'backwards',easing:'cubic-bezier(.18,.72,.25,1)'});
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
   const unsubscribe=observeMotion(stop);
   return ()=>{
     observer.disconnect(); changes.disconnect(); stop();
     unsubscribe();
   };
 },[active,ready]);
}

