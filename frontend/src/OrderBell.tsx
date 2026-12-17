import {Bell} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,type User} from './api';

type Notice = {id:string;orderId:string;at:string;description:string;orderStatus:string;needsAttention:boolean;task?:string};

export function OrderBell({user}:{user:User}){
 const [open,setOpen]=useState(false);
 const [items,setItems]=useState<Notice[]|null>(null);
 const [error,setError]=useState('');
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
   window.addEventListener('jinja-order-updated',refresh);
   window.addEventListener('focus',refresh);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{
     active=false;clearTimeout(timer);
     document.removeEventListener('visibilitychange',refresh);
     window.removeEventListener('jinja-order-updated',refresh);
     window.removeEventListener('focus',refresh);
   };
 },[open,user.id]);
 useEffect(()=>{
   if(!open)return;
   const close=()=>setOpen(false);
   const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node))close()};
   document.addEventListener('pointerdown',outside);
   window.addEventListener('hashchange',close);
   return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('hashchange',close)};
 },[open]);
 const unread=items?.some(n=>n.needsAttention)??false;
 return <div className="order-bell" ref={panel} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}}>
   <button ref={trigger} className="nav-action" data-unread={unread} aria-label={unread?'Notifikasi pesanan perlu perhatian':'Notifikasi pesanan'} aria-expanded={open} aria-controls="order-notices" onClick={()=>setOpen(!open)}><Bell aria-hidden="true"/>{unread&&<i aria-hidden="true"/>}</button>
   {open&&<section id="order-notices" className="order-notices" aria-label="Notifikasi pesanan"><strong>Notifikasi pesanan</strong>
     {error&&<p role="alert">{error}</p>}
     {!items&&!error&&<p>Memuat notifikasi…</p>}
     {items?.length===0&&<p>Belum ada pembaruan pesanan.</p>}
     <ul>{items?.map(n=><li key={n.id}><a data-unread={n.needsAttention} href={user.role==='partner'?'#ruang':(['Selesai','Menunggu pembayaran'].includes(n.orderStatus)?'#nota/':'#pesanan/')+encodeURIComponent(n.orderId)} onClick={()=>setOpen(false)}>{n.task || n.description}{n.needsAttention&&<span className="notice-unread-label"> · Perlu perhatian</span>}<small>Pesanan {n.orderId.slice(-6)} · {new Date(n.at).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})} WIB</small></a></li>)}</ul>
   </section>}
 </div>
}
