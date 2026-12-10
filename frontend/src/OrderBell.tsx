import {Bell} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,type User} from './api';

type Notice = {id:string;orderId:string;at:string;description:string};

export function OrderBell({user}:{user:User}){
 const [open,setOpen]=useState(false);
 const [items,setItems]=useState<Notice[]|null>(null);
 const [error,setError]=useState('');
 const storageKey='jinja-bell-'+user.id;
 const [seen,setSeen]=useState(()=>{try{return localStorage.getItem(storageKey)}catch{return null}});
 const panel=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   let active=true,busy=false;
   async function refresh(){
     if(document.hidden||busy)return;
     busy=true;
     try{
       const rows=await api<Notice[]>('/api/notifications');
       if(active){setItems(rows);setError('')}
     }catch(e){if(active)setError(errorText(e))}
     finally{busy=false}
   }
   void refresh();
   const timer=window.setInterval(refresh,30000);
   document.addEventListener('visibilitychange',refresh);
   return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
 },[open]);
 const latest=items?.[0]?.id;
 useEffect(()=>{
   if(open&&latest){
     setSeen(latest);
     try{localStorage.setItem(storageKey,latest)}catch{/* Penyimpanan perangkat opsional. */}
   }
 },[open,latest,storageKey]);
 useEffect(()=>{
   if(!open)return;
   const close=()=>setOpen(false);
   const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node))close()};
   document.addEventListener('pointerdown',outside);
   window.addEventListener('hashchange',close);
   return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('hashchange',close)};
 },[open]);
 const unread=!!latest&&latest!==seen&&!open;
 return <div className="order-bell" ref={panel} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}}}>
   <button ref={trigger} className="nav-action" aria-label={unread?'Notifikasi pesanan baru':'Notifikasi pesanan'} aria-expanded={open} aria-controls="order-notices" onClick={()=>setOpen(!open)}><Bell aria-hidden="true"/>{unread&&<i aria-hidden="true"/>}</button>
   {open&&<section id="order-notices" className="order-notices" aria-label="Notifikasi pesanan"><strong>Notifikasi pesanan</strong>
     {error&&<p role="alert">{error}</p>}
     {!items&&!error&&<p>Memuat notifikasi…</p>}
     {items?.length===0&&<p>Belum ada pembaruan pesanan.</p>}
     <ul>{items?.map(n=><li key={n.id}><a href={user.role==='partner'?'#ruang':'#nota/'+encodeURIComponent(n.orderId)} onClick={()=>setOpen(false)}>{n.description}<small>Pesanan {n.orderId.slice(-6)} · {new Date(n.at).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})} WIB</small></a></li>)}</ul>
   </section>}
 </div>
}
