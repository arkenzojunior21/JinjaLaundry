import {OrderReview} from './Reviews';
import {DeliveryInfo} from './DeliveryInfo';
import {useEffect,useRef,useState} from 'react';
import {ShoppingBag,CheckCircle2} from 'lucide-react';
import {api,rupiah,errorText,type Shop,type User,type Order} from './api';

// Pesanan milik pelanggan yang login diambil dari server. Setiap kartu memakai id untuk membuka nota yang sesuai.
export function CustomerOrders({user,login,orderId}:{user:User|null;login:()=>void;shops:Shop[];orderId?:string}){
 const [orders,setOrders]=useState<Order[]>([]),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 const revision=useRef(0);
 const [loading,setLoading]=useState(true),[cursor,setCursor]=useState(''),[next,setNext]=useState<string|null>(null);
 async function refresh(){
   const current=++revision.current;
   try{
     const result=orderId?{orders:[await api<Order>('/api/orders/'+encodeURIComponent(orderId))],next:null}:await api<{orders:Order[];next:string|null}>('/api/orders?page=1&before='+cursor);
     if(current===revision.current){setOrders(result.orders);setNext(result.next);setErr('')}
   }catch(e){if(current===revision.current)setErr(errorText(e))}finally{if(current===revision.current)setLoading(false)}
 }
 useEffect(()=>{
   if(!user)return;
   const check=()=>{if(!document.hidden)void refresh()};
   check();
   const timer=window.setInterval(check,15000);
   document.addEventListener('visibilitychange',check);
   return ()=>{revision.current++;window.clearInterval(timer);document.removeEventListener('visibilitychange',check)};
 },[user,cursor,orderId]);
 // Keputusan atas selisih biaya dikirim ke API agar perubahan status juga terlihat di sisi mitra.
 async function decision(id:string,action:string,bank?:string,proposedTotal?:number){setBusy(true);try{await api('/api/orders/'+id+'/action','POST',{action,bank,proposedTotal});await refresh()}catch(e){setErr(errorText(e))}finally{setBusy(false)}}
 const closed=(o:Order)=>Number(['Selesai','Ditolak','Dibatalkan'].includes(o.status));
 const displayOrders=[...orders].sort((a,b)=>closed(a)-closed(b)||b.createdAt.localeCompare(a.createdAt));
 return <section className="orders"><div className="sectionhead"><h1>{orderId?'Status pesanan':'Pesanan saya'}</h1>{user&&<button onClick={refresh}>Perbarui</button>}</div>{orderId&&<p><a href="#pesanan">← Semua pesanan</a></p>}{cursor&&<button onClick={()=>setCursor('')}>Halaman pertama</button>}{next&&<button onClick={()=>setCursor(next)}>Halaman berikutnya</button>}{err&&<p role="alert">{err}</p>}{!user?<div className="panel"><p>Masuk untuk melihat pesanan Anda.</p><button className="primary" onClick={login}>Masuk</button></div>:loading?<p role="status">Memuat pesanan…</p>:err&&!orders.length?null:orders.length===0?<div className="empty"><ShoppingBag/><h3>Belum ada pesanan</h3><a href="#toko-jinja">Jelajahi toko laundry</a></div>:displayOrders.map(o=><article className="panel order" key={o.id}><div className="sectionhead"><div><small>{o.id} · {new Date(o.createdAt).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})}</small><h2>{o.shopName}</h2></div><span className="pill"><CheckCircle2 size={14}/>{o.status}</span></div>{o.delivery&&<DeliveryInfo delivery={o.delivery}/>} {o.items.map(i=><div className="line" key={i.serviceId}><span>{i.name} · {i.quantity} {i.unit}</span><b>{rupiah(i.price)}/{i.unit}</b></div>)}<p>Total pesanan <b>{rupiah(o.total)}</b></p>{<p><a className="primary" href={'#nota/'+o.id}>{o.status==='Menunggu pembayaran'?'Lanjut pembayaran':o.status==='Menunggu jadwal'?'Lihat permintaan jemput':'Lihat nota'}</a></p>}{o.reason&&<p>Alasan: {o.reason}</p>}{o.weightStatus!=='none'&&<div className="adjust"><strong>Hasil penimbangan</strong>{o.items.filter(i=>i.unit==='kg').map(i=><p key={i.serviceId}>{i.name}: {o.actualQuantities[i.serviceId]} kg × {rupiah(i.price)}</p>)}<p>Estimasi {rupiah(o.estimatedTotal)} · Total aktual {rupiah(o.proposedTotal)} · Selisih {rupiah(o.proposedTotal-o.estimatedTotal)}</p>{o.weightStatus==='pending'?<><button className="primary" disabled={busy} onClick={()=>decision(o.id,'approve',undefined,o.proposedTotal)}>Setujui total</button> <button disabled={busy} onClick={()=>decision(o.id,'decline',undefined,o.proposedTotal)}>Tolak perubahan</button></>:<small>{o.weightStatus==='declined'?'Perubahan ditolak':'Berat dikonfirmasi'}</small>}</div>}{o.status==='Sudah diserahkan'&&<div className="completion-confirm"><p>Toko mencatat cucian sudah diserahkan. Konfirmasi setelah Anda menerimanya.</p><button className="primary" disabled={busy} onClick={()=>{if(window.confirm('Apakah Anda sudah menerima cucian dan ingin menyelesaikan pesanan?'))void decision(o.id,'confirm-completion')}}>Konfirmasi pesanan selesai</button></div>}{(o.status==='Selesai'||o.review)&&<OrderReview id={o.id} review={o.review} onSaved={refresh}/>}</article>)}</section>
}
