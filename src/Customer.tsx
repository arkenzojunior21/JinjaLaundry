import {TransferDetails} from './Banks';
import {useEffect,useState} from 'react';
import {ArrowLeft,Clock,MapPin,ShoppingBag,CheckCircle2} from 'lucide-react';
import {api,rupiah,errorText,type Shop,type User,type Order} from './api';

export type Draft={shopId:string;quantities:Record<string,number>};
type DetailProps={shop:Shop;user:User|null;draft:Draft;setDraft:(draft:Draft)=>void;login:()=>void;placed:(id:string)=>void};
export function Detail({shop,user,draft,setDraft,login,placed}:DetailProps){
 const [err,setErr]=useState(''),[busy,setBusy]=useState(false),[key,setKey]=useState(()=>crypto.randomUUID()),[review,setReview]=useState(false);
 const quantities=draft.shopId===shop.id?draft.quantities:{};
 const rows=shop.services.filter(s=>s.available&&quantities[s.id]>0);
 const total=rows.reduce((sum,s)=>sum+s.price*quantities[s.id],0);
 function quantity(id:string,n:number){
 if(draft.shopId&&draft.shopId!==shop.id&&Object.values(draft.quantities).some(Boolean)&&!confirm('Keranjang masih berisi layanan toko lain. Ganti dengan pesanan toko ini?'))return;
 setDraft({shopId:shop.id,quantities:{...quantities,[id]:Math.max(0,Math.min(999,n))}});setKey(crypto.randomUUID());setErr('');
 }
 async function submit(){
 if(!user){login();return}
 if(user.role!=='customer'){setErr('Gunakan akun pelanggan untuk memesan.');return}
 if(!review){setReview(true);return}
 setBusy(true);try{const order=await api<Order>('/api/orders','POST',{shopId:shop.id,items:rows.map(s=>({serviceId:s.id,quantity:quantities[s.id]})),requestId:key});setDraft({shopId:'',quantities:{}});placed(order.id)}catch(e){setErr(errorText(e))}finally{setBusy(false)}
 }
 return <section className="detail"><a className="back" href="#"><ArrowLeft size={17}/>Jelajahi toko</a><div className="storebanner"><img src={shop.photo} alt={shop.name}/><div><span className="location">TOKO DEMO · SURABAYA</span><h1>{shop.name}</h1><p><MapPin size={17}/>{shop.address} · {shop.area}</p><p><Clock size={17}/>{shop.hours}</p></div></div>
 <div className="detailgrid"><section className="panel"><h2>{review?'Periksa pesanan':'Pilih layanan'}</h2>{review?<><p>Serah terima cucian di {shop.name}. Total layanan kiloan mengikuti berat aktual setelah penimbangan.</p>{rows.map(s=><div className="line" key={s.id}><span>{s.name} · {quantities[s.id]} {s.unit}</span><b>{rupiah(s.price*quantities[s.id])}</b></div>)}<p><a href="#ketentuan" target="_blank" rel="noreferrer">Baca ketentuan pemesanan</a></p><button onClick={()=>setReview(false)}>Ubah layanan</button></>:shop.services.map(s=><div className="line" key={s.id}><div><strong>{s.name}</strong><small>{rupiah(s.price)}/{s.unit} · {s.eta}</small></div>{s.available?<div className="stepper"><button aria-label={'Kurangi '+s.name} disabled={!quantities[s.id]} onClick={()=>quantity(s.id,(quantities[s.id]||0)-1)}>−</button><span>{quantities[s.id]||0}</span><button aria-label={'Tambah '+s.name} onClick={()=>quantity(s.id,(quantities[s.id]||0)+1)}>+</button></div>:<small>Tidak tersedia</small>}</div>)}</section>
 <aside className="panel summary"><ShoppingBag/><h2>Ringkasan cucian</h2>{rows.length?rows.map(s=><p key={s.id}>{s.name} · {quantities[s.id]} {s.unit}</p>):<p>Pilih layanan dan jumlah cucian.</p>}<div className="line"><span>Estimasi total</span><strong>{rupiah(total)}</strong></div><button className="primary" disabled={!rows.length||busy} onClick={submit}>{busy?'Menyimpan…':review?'Konfirmasi pesanan':'Lanjutkan pesanan'}</button>{err&&<p role="alert">{err}</p>}</aside></div></section>
}
export function CustomerOrders({user,login,shops}:{user:User|null;login:()=>void;shops:Shop[]}){
 const [orders,setOrders]=useState<Order[]>([]),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 async function refresh(){try{setOrders(await api<Order[]>('/api/orders'));setErr('')}catch(e){setErr(errorText(e))}}
 useEffect(()=>{if(user)void refresh()},[user]);
 async function decision(id:string,action:string,bank?:string){setBusy(true);try{await api('/api/orders/'+id+'/action','POST',{action,bank});await refresh()}catch(e){setErr(errorText(e))}finally{setBusy(false)}}
 return <section className="orders"><div className="sectionhead"><h1>Pesanan saya</h1>{user&&<button onClick={refresh}>Perbarui</button>}</div>{err&&<p role="alert">{err}</p>}{!user?<div className="panel"><p>Masuk untuk melihat pesanan Anda.</p><button className="primary" onClick={login}>Masuk</button></div>:orders.length===0?<div className="empty"><ShoppingBag/><h3>Belum ada pesanan</h3><a href="#">Jelajahi toko laundry</a></div>:orders.map(o=><article className="panel order" key={o.id}><div className="sectionhead"><div><small>{o.id}</small><h2>{o.shopName}</h2></div><span className="pill"><CheckCircle2 size={14}/>{o.status}</span></div>{o.items.map(i=><div className="line" key={i.serviceId}><span>{i.name} · {i.quantity} {i.unit}</span><b>{rupiah(i.price)}/{i.unit}</b></div>)}<p>Total pesanan <b>{rupiah(o.total)}</b></p>{o.prepaid?<p><a className="primary" href={'#nota/'+o.id}>{o.status==='Menunggu pembayaran'?'Lanjut pembayaran':'Lihat nota'}</a></p>:o.payment?<><TransferDetails payment={o.payment}/>{o.payment.status==='Menunggu transfer'&&<button disabled={busy} onClick={()=>decision(o.id,'transferred')}>Saya sudah transfer</button>}</>:['Diproses','Selesai'].includes(o.status)&&<section><strong>Pembayaran</strong>{shops.find(s=>s.id===o.shopId)?.accounts?.length?<p>{shops.find(s=>s.id===o.shopId)?.accounts?.map(a=><button key={a.bank} disabled={busy} onClick={()=>decision(o.id,'invoice',a.bank)}>Transfer {a.bank}</button>)}</p>:<p>Bayar di toko. Mitra belum menyediakan rekening transfer.</p>}</section>}{o.reason&&<p>Alasan: {o.reason}</p>}{o.weightStatus!=='none'&&<div className="adjust"><strong>Hasil penimbangan</strong>{o.items.filter(i=>i.unit==='kg').map(i=><p key={i.serviceId}>{i.name}: {o.actualQuantities[i.serviceId]} kg × {rupiah(i.price)}</p>)}<p>Estimasi {rupiah(o.estimatedTotal)} · Total aktual {rupiah(o.proposedTotal)} · Selisih {rupiah(o.proposedTotal-o.estimatedTotal)}</p>{o.weightStatus==='pending'?<><button className="primary" disabled={busy} onClick={()=>decision(o.id,'approve')}>Setujui total</button> <button disabled={busy} onClick={()=>decision(o.id,'decline')}>Tolak perubahan</button></>:<small>{o.weightStatus==='declined'?'Perubahan ditolak':'Berat dikonfirmasi'}</small>}</div>}</article>)}</section>
}
