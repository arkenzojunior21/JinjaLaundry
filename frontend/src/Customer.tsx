import './order-groups.css';
import './order-list.css';
import {Loyalty,PlanStarter} from './Loyalty';
import {OrderReview} from './Reviews';
import {DeliveryInfo} from './DeliveryInfo';
import {useEffect,useRef,useState} from 'react';
import './customer-orders.css';
import {ShoppingBag,Store,RefreshCw,MapPin,Clock3,SlidersHorizontal,ChevronLeft,ChevronRight} from 'lucide-react';
import {api,rupiah,errorText,type Shop,type User,type Order} from './api';

const orderDate=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'});

function OrderShop({shop,name}:{shop?:Shop;name:string}){
 const [failed,setFailed]=useState('');
 const photo=shop?.photo;
 return <div className="ordered-shop">
   <div className="ordered-photo">
     {photo&&photo!==failed?<img src={photo} alt="" loading="lazy" onError={()=>setFailed(photo)}/>:<Store size={34} aria-hidden="true"/>}
   </div>
   <div>
     <h2>{name}</h2>
     {shop&&<>
       <div><MapPin size={16} aria-hidden="true"/>{shop.address||shop.area}</div>
       {shop.hours&&<div><Clock3 size={16} aria-hidden="true"/>{shop.hours}</div>}
     </>}
   </div>
 </div>;
}

const defaults={group:'',date:'',status:'',method:'',customerPage:'1'};
type OrderPage={orders:Order[];total:number;size:number;pageNumber:number;statuses:string[]};

// Pesanan milik pelanggan yang login diambil dari server. Setiap kartu memakai id untuk membuka nota yang sesuai.
export function CustomerOrders({user,login,orderId,repeat,shops}:{repeat:(shop:Shop,order:Order)=>void;user:User|null;login:()=>void;shops:Shop[];orderId?:string}){
 const [orders,setOrders]=useState<Order[]>([]),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 const revision=useRef(0);
 const [loading,setLoading]=useState(true);
 const [filters,setFilters]=useState(defaults);
 const [showFilters,toggleFilters]=useState(false);
 const activeFilters=[filters.date,filters.status,filters.method].filter(Boolean).length;
 const [info,setInfo]=useState<Omit<OrderPage,'orders'>>({total:0,size:1,pageNumber:1,statuses:[]});
 const results=useRef<HTMLParagraphElement>(null);
 const scrollPending=useRef(false);
 const {total,size,pageNumber,statuses}=info;
 const pages=Math.ceil(total/size);
 const filtered=Boolean(filters.group||filters.date||filters.method||filters.status);
 function change(update:Partial<typeof defaults>,scroll=false){
   revision.current++;
   setLoading(true);
   setErr('');
   scrollPending.current=scroll;
   setOrders([]);
   setFilters(prev=>({...prev,customerPage:'1',...update}));
 }
 useEffect(()=>{
   if(!loading && scrollPending.current){
     scrollPending.current=false;
     results.current?.focus({preventScroll:true});
     results.current?.scrollIntoView({block:'start'});
   }
 },[loading]);
 async function refresh(){
   const current=++revision.current;
   try{
     const result=orderId
       ? {orders:[await api<Order>('/api/orders/'+encodeURIComponent(orderId))],total:1,size:1,pageNumber:1,statuses:[]}
       : await api<OrderPage>('/api/orders?'+new URLSearchParams({page:'1',...filters}));
     if(current===revision.current){
       const {orders,...metadata}=result;
       setOrders(orders);
       setInfo(metadata);
       setErr('');
     }
   }catch(e){if(current===revision.current)setErr(errorText(e))}finally{if(current===revision.current)setLoading(false)}
 }
 useEffect(()=>{
   if(!user)return;
   const check=()=>{if(!document.hidden)void refresh()};
   check();
   const timer=window.setInterval(check,15000);
   document.addEventListener('visibilitychange',check);
   return ()=>{revision.current++;window.clearInterval(timer);document.removeEventListener('visibilitychange',check)};
 },[user,filters,orderId]);
 // Keputusan atas selisih biaya dikirim ke API agar perubahan status juga terlihat di sisi mitra.
 async function decision(id:string,action:string,bank?:string,proposedTotal?:number){setBusy(true);try{await api('/api/orders/'+id+'/action','POST',{action,bank,proposedTotal});await refresh()}catch(e){setErr(errorText(e))}finally{setBusy(false)}}
 const numbers=Array.from({length:Math.min(pages,5)},(_,i)=>Math.max(1,Math.min(pageNumber-2,pages-4))+i);
 return <section className="orders customer-orders"><div className="sectionhead"><h1>{orderId?'Status pesanan':'Pesanan saya'}</h1>{user&&<button onClick={refresh}><RefreshCw size={16} aria-hidden="true"/>Perbarui</button>}</div>{orderId&&<p><a href="#pesanan">← Semua pesanan</a></p>}
 {user&&!orderId&&<>
   <Loyalty key={user.id} shops={shops} repeat={repeat}/>
   <div role="group" aria-label="Kelompok pesanan" className="order-groups">
     {[['','Semua'],['active','Aktif'],['closed','Riwayat']].map(([group,label])=>
       <button key={group} aria-pressed={filters.group===group} onClick={()=>change({group,status:''})}>{label}</button>)}
   </div>
   <div className="order-filters" role="group" aria-label="Filter pesanan" data-expanded={showFilters}>
     <button className="order-toggle" aria-expanded={showFilters} onClick={()=>toggleFilters(!showFilters)}>
       <SlidersHorizontal size={16} aria-hidden="true"/>Filter{activeFilters?' ('+activeFilters+')':''}
     </button>
     <label>Tanggal pesanan (WIB)
       <input type="date" value={filters.date} onChange={e=>change({date:e.target.value})}/>
     </label>
     <label>Status pesanan
       <select value={filters.status} onChange={e=>change({status:e.target.value})}>
         <option value="">Semua status</option>
         {[...new Set([...statuses,filters.status])].filter(Boolean).map(status=><option key={status}>{status}</option>)}
       </select>
     </label>
     <label>Metode pengantaran
       <select value={filters.method} onChange={e=>change({method:e.target.value})}>
         <option value="">Semua metode</option>
         <option value="pickup">Antar-jemput oleh toko</option>
         <option value="self">Antar sendiri ke toko</option>
       </select>
     </label>
     <button disabled={!filtered} onClick={()=>change(defaults)}>Reset filter</button>
   </div>
   <p className="order-count" ref={results} tabIndex={-1} aria-live="polite">
     {!loading&&!err&&total>0&&`${(pageNumber-1)*size+1}–${Math.min(total,pageNumber*size)} dari ${total} pesanan · Terbaru dahulu`}
   </p>
 </>}
 {err&&<p role="alert">{err}</p>}{!user?<div className="panel"><p>Masuk untuk melihat pesanan Anda.</p><button className="primary" onClick={login}>Masuk</button></div>:loading?<p role="status">Memuat pesanan…</p>:err&&!orders.length?null:!orders.length&&filtered?<p role="status">Tidak ada pesanan yang cocok. Ubah atau reset filter.</p>:orders.length===0?<div className="empty"><ShoppingBag/><h3>Belum ada pesanan</h3><a href="#toko-jinja">Jelajahi toko laundry</a></div>:orders.map(o=>{
   const shop=shops.find(s=>s.id===o.shopId);
   const tone=['Ditolak','Dibatalkan'].includes(o.status)?'cancelled':o.status==='Selesai'?'done':'active';
   return <article className="panel order" key={o.id}>
     <header className="ordered-head">
       <strong className="ordered-status pill" data-tone={tone}>{o.status}</strong>
       <div className="ordered-reference"><time dateTime={o.createdAt}>{orderDate.format(new Date(o.createdAt))} WIB</time><small>{o.id}</small></div>
     </header>
     <div className="ordered-body">
       <OrderShop shop={shop} name={o.shopName}/>
       <div className="ordered-services">
         <strong>{o.delivery?'Antar-jemput oleh toko':'Antar sendiri ke toko'}</strong>
         {o.items.map(i=>{
           const quantity=o.weightStatus==='approved'?(o.actualQuantities?.[i.serviceId]??i.quantity):i.quantity;
           return <div key={i.serviceId}><span>{i.name} · {quantity.toLocaleString('id-ID')} {i.unit}</span><span>{rupiah(i.price)}/{i.unit}</span></div>;
         })}
       </div>
       <div className="ordered-actions">
         <span>Total pesanan</span><b>{rupiah(o.total)}</b>
         <a className="primary" href={'#nota/'+o.id}>{o.delivery?.proposal?'Tinjau perubahan jadwal':o.status==='Menunggu pembayaran'?'Lanjut pembayaran':o.status==='Menunggu jadwal'?'Lihat permintaan jemput':'Lihat nota'}</a>
         {o.status==='Selesai'&&shop?.active&&<button onClick={()=>{
           if(window.confirm('Buka draf baru dengan layanan yang masih tersedia? Periksa kembali tarif, alamat, dan jadwal.'))repeat(shop,o);
         }}>Pesan ulang</button>}
       </div>
     </div>
     {o.dueAt&&['Diterima','Diproses'].includes(o.status)&&<p>Target selesai · {orderDate.format(new Date(o.dueAt))} WIB</p>}
     {o.status==='Diproses'&&o.production?.length?<p>Tahap terbaru · {o.production.at(-1)?.step}</p>:null}
     {o.status==='Sudah diserahkan'&&o.disputeUntil&&<p>Masa sanggah sampai {orderDate.format(new Date(o.disputeUntil))} WIB. Ajukan laporan di nota jika ada kendala.</p>}
     {o.status==='Selesai'&&<PlanStarter orderId={o.id}/>}
     {o.delivery&&<DeliveryInfo delivery={o.delivery}/>}
     {o.reason&&<p>Alasan: {o.reason}</p>}{o.weightStatus!=='none'&&<div className="adjust"><strong>Hasil penimbangan</strong>{o.items.filter(i=>i.unit==='kg').map(i=><p key={i.serviceId}>{i.name}: {o.actualQuantities[i.serviceId]} kg × {rupiah(i.price)}</p>)}<p>Estimasi {rupiah(o.estimatedTotal)} · Total aktual {rupiah(o.proposedTotal)} · Selisih {rupiah(o.proposedTotal-o.estimatedTotal)}</p>{o.weightStatus==='pending'?<><button className="primary" disabled={busy} onClick={()=>decision(o.id,'approve',undefined,o.proposedTotal)}>Setujui total</button> <button disabled={busy} onClick={()=>decision(o.id,'decline',undefined,o.proposedTotal)}>Tolak perubahan</button></>:<small>{o.weightStatus==='declined'?'Perubahan ditolak':'Berat dikonfirmasi'}</small>}</div>}{o.status==='Sudah diserahkan'&&<div className="completion-confirm"><p>Toko mencatat cucian sudah diserahkan. Konfirmasi setelah Anda menerimanya.</p><button className="primary" disabled={busy} onClick={()=>{if(window.confirm('Apakah Anda sudah menerima cucian dan ingin menyelesaikan pesanan?'))void decision(o.id,'confirm-completion')}}>Konfirmasi pesanan selesai</button></div>}{(o.status==='Selesai'||o.review)&&<OrderReview id={o.id} review={o.review} onSaved={refresh}/>}</article>})}
 {user&&!orderId&&!loading&&orders.length>0&&pages>1&&<nav className="directory-pages" aria-label="Halaman pesanan">
   <button aria-label="Sebelumnya" disabled={pageNumber===1} onClick={()=>change({customerPage:String(pageNumber-1)},true)}><ChevronLeft aria-hidden="true"/><span>Sebelumnya</span></button>
   {numbers.map(n=><button key={n} aria-current={pageNumber===n?'page':undefined} aria-label={'Halaman '+n} onClick={()=>change({customerPage:String(n)},true)}>{n}</button>)}
   <button aria-label="Selanjutnya" disabled={pageNumber===pages} onClick={()=>change({customerPage:String(pageNumber+1)},true)}><span>Selanjutnya</span><ChevronRight aria-hidden="true"/></button>
 </nav>}
 </section>
}
