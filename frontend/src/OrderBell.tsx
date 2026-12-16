import {Bell} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,type User} from './api';

type Notice = {id:string;orderId:string;at:string;description:string;orderStatus:string;needsAttention:boolean};

export function OrderBell({user}:{user:User}){
 const [open,setOpen]=useState(false);
 const [items,setItems]=useState<Notice[]|null>(null);
 const [error,setError]=useState('');
 // Pisahkan riwayat baca berdasarkan id akun agar satu perangkat bisa dipakai bergantian.
 const storageKey='jinja-bell-'+user.id;
 const [legacySeen]=useState(()=>{try{return localStorage.getItem(storageKey)}catch{return null}});
 const readKey=storageKey+'-read';
 const [read,setRead]=useState<string[]>(()=>{try{const value=JSON.parse(localStorage.getItem(readKey)||'[]');return Array.isArray(value)?value.map(String):[]}catch{return []}});
 const panel=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   let active=true,busy=false,queued=false,timer=0;
   const interval=open?5000:15000;
   let delay=interval;
   // Jika permintaan lama belum selesai, antrekan satu penyegaran agar respons tidak saling menimpa.
   async function refresh(){
     if(!active||document.hidden)return;
     if(busy){queued=true;return}
     clearTimeout(timer);busy=true;
     try{
       const rows=await api<Notice[]>('/api/notifications');
       if(active){delay=interval;setItems(rows);setError('')}
     }catch(e){delay=Math.min(60000,delay*2);if(active)setError(errorText(e))}
     finally{busy=false;if(queued){queued=false;void refresh()}else if(active&&!document.hidden)timer=window.setTimeout(refresh,delay)}
   }
   void refresh();
   // Event storage menyelaraskan tanda baca di tab lain pada browser yang sama.
   function syncRead(event:StorageEvent){
     if(event.key!==readKey)return;
     try{
       const ids=JSON.parse(event.newValue||'[]');
       if(Array.isArray(ids))setRead(ids.map(String));
     }catch{ /* Ignore malformed local data. */ }
   }
   window.addEventListener('storage',syncRead);
   window.addEventListener('jinja-order-updated',refresh);
   window.addEventListener('focus',refresh);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{
     active=false;clearTimeout(timer);
     document.removeEventListener('visibilitychange',refresh);
     window.removeEventListener('storage',syncRead);
     window.removeEventListener('jinja-order-updated',refresh);
     window.removeEventListener('focus',refresh);
   };
 },[open,readKey]);
 const legacyIndex=legacySeen?items?.findIndex(item=>String(item.id)===legacySeen)??-1:-1;
 const isUnread=(notice:Notice,index:number)=>notice.needsAttention && !read.includes(String(notice.id)) && !(legacyIndex>=0 && index>=legacyIndex);
 // Id yang dibaca dicatat di perangkat. Kebutuhan tindakan tetap mengikuti status dari server.
 function markRead(id:string){
   const next=[...new Set([...read,String(id)])];
   setRead(next);
   try{localStorage.setItem(readKey,JSON.stringify(next))}catch{/* Penyimpanan perangkat opsional. */}
 }
 useEffect(()=>{
   if(!open)return;
   const close=()=>setOpen(false);
   const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node))close()};
   document.addEventListener('pointerdown',outside);
   window.addEventListener('hashchange',close);
   return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('hashchange',close)};
 },[open]);
 const unread=items?.some(isUnread)??false;
 return <div className="order-bell" ref={panel} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}}>
   <button ref={trigger} className="nav-action" data-unread={unread} aria-label={unread?'Notifikasi pesanan belum dibuka':'Notifikasi pesanan'} aria-expanded={open} aria-controls="order-notices" onClick={()=>setOpen(!open)}><Bell aria-hidden="true"/>{unread&&<i aria-hidden="true"/>}</button>
   {open&&<section id="order-notices" className="order-notices" aria-label="Notifikasi pesanan"><strong>Notifikasi pesanan</strong>
     {error&&<p role="alert">{error}</p>}
     {!items&&!error&&<p>Memuat notifikasi…</p>}
     {items?.length===0&&<p>Belum ada pembaruan pesanan.</p>}
     <ul>{items?.map((n,index)=><li key={n.id}><a data-unread={isUnread(n,index)} href={user.role==='partner'?'#ruang':(['Selesai','Menunggu pembayaran'].includes(n.orderStatus)?'#nota/':'#pesanan/')+encodeURIComponent(n.orderId)} onClick={()=>{markRead(n.id);setOpen(false)}}>{n.description}{isUnread(n,index)&&<span className="notice-unread-label"> · Belum dibuka</span>}<small>Pesanan {n.orderId.slice(-6)} · {new Date(n.at).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})} WIB</small></a></li>)}</ul>
   </section>}
 </div>
}
