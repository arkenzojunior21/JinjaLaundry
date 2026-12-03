import {useEffect,useState} from 'react';
import {api,errorText,rupiah,type Shop,type Order} from './api';
import {banks,TransferDetails} from './Banks';

export function Receipt({id,shops,demoMode}:{demoMode:boolean;id:string;shops:Shop[]}){
 const [order,setOrder]=useState<Order|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const path='/api/orders/'+encodeURIComponent(id);
 useEffect(()=>{
   let active=true;
   const refresh=()=>{void api<Order>(path).then(result=>{if(active)setOrder(result)}).catch(e=>{if(active)setError(errorText(e))})};
   refresh();
   window.addEventListener('focus',refresh);
   return ()=>{active=false;window.removeEventListener('focus',refresh)};
 },[path]);
 useEffect(()=>{
   if(order?.payment?.status!=='Menunggu verifikasi')return;
   let active=true;
   const timer=window.setInterval(()=>{
     if(!document.hidden)void api<Order>(path).then(updated=>{if(active)setOrder(updated)}).catch(()=>{});
   },5000);
   return ()=>{active=false;window.clearInterval(timer)};
 },[path,order?.payment?.status]);
 async function act(action:string,bank?:string){
   setBusy(true);setError('');
   try{setOrder(await api<Order>(path+'/action','POST',{action,bank}))}catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 if(!order)return <p role="status">{error||'Memuat pembayaran…'}</p>;
 const shop=shops.find(s=>s.id===order.shopId);
 const methods:string[]=(shop?.accounts||[]).map(a=>a.bank);
 if(shop?.qris)methods.push('QRIS');
 const demo=demoMode&&shop&&!methods.length&&/^[1-8]$/.test(shop.id);
 if(demo)methods.push(...banks,'QRIS');
 const paying=order.status==='Menunggu pembayaran';
 const paid=order.payment?.status==='Lunas'?order.payment.amount:0;
 return <section className="receipt panel">
 <header><img width="44" src="/images/jinja-mark.svg" alt="JINJA"/><div><h1>{paying?'Pembayaran':'Nota pesanan'}</h1><strong>{order.shopName}</strong></div></header>
 <div className="payment-outcome" role="status">
   {order.payment?.status==='Menunggu verifikasi'?<><strong>Toko sedang memeriksa transfermu</strong><p>Konfirmasi sudah terkirim. Simpan nota ini dan tunggu hasil verifikasi. Kamu tidak perlu membayar lagi.</p></>:
    order.payment?.status==='Lunas'?<><strong>Pembayaran {rupiah(order.payment.amount)} sudah terverifikasi</strong><p>Pantau progres cucian melalui Pesanan saya.</p></>:
    <><span>{order.payment?'Jumlah transfer':'Bayar sekarang'}</span><strong>{rupiah(order.payment?.amount??order.total)}</strong></>}
 </div>
 <p>{order.id} · {new Date(order.createdAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB<br/>{order.customerName}</p>
 {order.items.map(item=><div className="line" key={item.serviceId}><span>{item.name}<small>{item.quantity} {item.unit} × {rupiah(item.price)}</small></span><b>{rupiah(Math.round(item.quantity*item.price))}</b></div>)}
 <div className="line"><strong>Total awal</strong><b>{rupiah(order.estimatedTotal)}</b></div>
 {order.total!==order.estimatedTotal&&<p>Total setelah timbang: {rupiah(order.total)} · {paid>order.total?'Kelebihan bayar':'Kekurangan bayar'} {rupiah(Math.abs(order.total-paid))}. Selesaikan selisih dengan mitra di toko.</p>}
 <p>Status pesanan <strong>{order.status}</strong></p>
 {order.payment?<TransferDetails payment={order.payment}/>:<><h2>Pilih metode pembayaran</h2>{demo&&<p>Simulasi toko demo. Jangan mengirim uang.</p>}<div className="receipt-methods">{methods.map(bank=><button disabled={busy} key={bank} onClick={()=>act('invoice',bank)}>{bank==='QRIS'?bank:<img width="66" height="28" style={{objectFit:'contain'}} src={'/images/bank-'+bank.toLowerCase()+'.svg'} alt={bank}/>}</button>)}</div>{!methods.length&&<p>Mitra belum mengatur rekening atau QRIS toko.</p>}</>}
 {order.payment?.status==='Menunggu transfer'&&<button className="primary" disabled={busy} onClick={()=>act('transferred')}>{order.payment.demo?'Simulasikan pembayaran':'Saya sudah membayar'}</button>}
 {error&&<p role="alert">{error}</p>}
 {!paying&&<div className="receipt-actions"><button onClick={()=>window.print()}>Cetak nota</button><a href="#pesanan">Lihat status pesanan</a></div>}
 </section>
}
