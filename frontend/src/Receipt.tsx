import {ArrowLeft} from 'lucide-react';
import {confirmAction} from './confirmAction';
import {OrderDetails} from './OrderDetails';
import {DeliveryInfo} from './DeliveryInfo';
import {useEffect,useState} from 'react';
import {api,errorText,rupiah,type Shop,type Order} from './api';
import './receipt.css';
import {TransferDetails,PaymentLogo} from './Banks';


// Nota dibuka berdasarkan id dari URL. Gunakan respons server untuk menampilkan jumlah dan status yang berlaku.
export function Receipt({id,shops}:{demoMode:boolean;id:string;shops:Shop[]}){
 const [order,setOrder]=useState<Order|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 const pendingKey='jinja-checkout-pending:'+id;
 const [checkout,setCheckout]=useState(()=>{try{return sessionStorage.getItem(pendingKey)==='1'}catch{return false}});
 function showReceipt(){
   try{sessionStorage.removeItem(pendingKey)}catch{/* Tab tanpa penyimpanan. */}
   setCheckout(false);
 }
 const path='/api/orders/'+encodeURIComponent(id);
 useEffect(()=>{
   let active=true;
   const refresh=()=>{void api<Order>(path).then(result=>{if(active)setOrder(result)}).catch(e=>{if(active)setError(errorText(e))})};
   refresh();
   return ()=>{active=false};
 },[path,attempt]);
 // Periksa perubahan pembayaran selama nota terbuka agar hasil simulasi di perangkat lain dapat terlihat.
 useEffect(()=>{
   const auto=order?.payment?.provider==='midtrans' && order.payment.status==='Menunggu transfer';
   if(!order || ['Dibatalkan','Ditolak','Selesai','Sudah diserahkan'].includes(order.status) || busy)return;
   let active=true,checking=false;
   async function check(){
     if(document.hidden||checking)return;
     checking=true;
     try {
       const updated=auto?await api<Order>(path+'/action','POST',{action:'sync-qris'}):await api<Order>(path);
       if(active){setOrder(updated);setError('')}
     } catch(e){if(active)setError(errorText(e))} finally{checking=false}
   }
   void check();
   const timer=window.setInterval(check,5000);
   document.addEventListener('visibilitychange',check);
   return ()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',check)};
 },[path,busy,order?.status,order?.payment?.provider,order?.payment?.status]);
 // Nama aksi menghubungkan tombol nota dengan cabang action pada endpoint pesanan.
 async function act(action:string,bank?:string,proposedTotal?:number){
   setBusy(true);setError('');
   try{
     const updated=await api<Order>(path+'/action','POST',{action,bank,proposedTotal});
     if(action==='invoice'){
       setCheckout(true);
       try{sessionStorage.setItem(pendingKey,'1')}catch{/* Tab tanpa penyimpanan. */}
     }
     setOrder(updated);
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 const back=<a className="receipt-back" href="#pesanan"><ArrowLeft size={18} aria-hidden="true"/>Kembali ke pesanan saya</a>;
 if(!order)return <>{back}{error?<div role="alert">{error} <button onClick={()=>{setError('');setAttempt(a=>a+1)}}>Coba lagi</button></div>:<p role="status">Memuat pembayaran…</p>}</>;
 const shop=shops.find(s=>s.id===order.shopId);
 const methods=order.paymentMethods??(shop?.automaticQris?['QRIS']:[]);
 const paying=order.status==='Menunggu pembayaran';
 const automatic=order.payment?.provider==='midtrans';
 const paid=order.payment?.status==='Lunas'?order.payment.amount:0;
 const statusLabel:Record<string,string>={'Menunggu jadwal':'Menunggu konfirmasi jadwal dari toko','Dalam penjemputan':'Kurir berangkat menjemput','Dalam pengantaran':'Sedang diantar'};
 const payment=order.payment;
 if(checkout && payment?.status==='Lunas' && !['Dibatalkan','Ditolak','Selesai','Sudah diserahkan'].includes(order.status))return <section className="receipt panel payment-success">{back}
   <h1>Selamat, pembayaran berhasil!</h1>
   <p>{order.shopName} · {rupiah(payment.amount)} melalui {payment.bank}{payment.sandbox||payment.demo?' (simulasi)':''}.</p>
   <button className="primary" onClick={showReceipt}>Lihat nota pesanan</button>
 </section>;
 return <section className="receipt panel invoice-sheet">{back}
 <header><h1>{paying?'Pembayaran':'Nota pesanan'}</h1><div className="invoice-issuer"><strong>{order.shopName}</strong><img className="jinja-logo" src="/images/jinja-logo.png" alt="JINJA Laundry"/></div></header>
 <dl className="receipt-identifiers">
   <div><dt>Pemesan</dt><dd>{order.customerName}</dd></div>
   <div><dt>Tanggal pesanan</dt><dd>{new Date(order.createdAt).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})} WIB</dd></div>
   <div><dt>Nomor nota</dt><dd>{order.id}</dd></div>
 </dl>
 <table className="invoice-items" aria-label="Rincian cucian">
 <thead><tr><th scope="col">Layanan</th><th scope="col">Harga</th><th scope="col">Jumlah</th><th scope="col">Total</th></tr></thead>
 <tbody>{order.items.map(item=>{
   const qty=order.weightStatus==='approved'?(order.actualQuantities[item.serviceId]??item.quantity):item.quantity;
   return <tr key={item.serviceId}><th scope="row">{item.name}</th><td>{rupiah(item.price)}</td><td>{qty.toLocaleString('id-ID')} {item.unit}</td><td>{rupiah(Math.round(qty*item.price))}</td></tr>;
 })}</tbody></table>
 <dl className="invoice-totals">{order.delivery&&<><div><dt>Subtotal cucian</dt><dd>{rupiah(order.total-order.delivery.fee)}</dd></div><div><dt>Ongkir pulang-pergi</dt><dd>{rupiah(order.delivery.fee)}</dd></div></>}
 <div><dt>{order.items.some(i=>i.unit==='kg')&&order.weightStatus!=='approved'?'Estimasi total':'Total pesanan'}</dt><dd>{rupiah(order.total)}</dd></div></dl>
 <dl className="invoice-status">
 <div><dt>Pembayaran</dt><dd>{payment?.status==='Lunas'?(payment.sandbox||payment.demo?'Lunas (simulasi)':'Lunas'):payment?.status??'Belum dibayar'}{payment&&' · '+payment.bank}</dd></div>
 {paid>0&&<div><dt>Jumlah dibayar</dt><dd>{rupiah(paid)}</dd></div>}
 <div><dt>Serah terima</dt><dd>{order.delivery?'Jemput & antar':'Antar sendiri'}</dd></div>
 <div><dt>Status pesanan</dt><dd role="status" className="order-progress">{statusLabel[order.status]??order.status}</dd></div>
 </dl>
 {order.delivery&&<DeliveryInfo delivery={order.delivery}/>}
 {order.payment?<>{order.payment.status!=='Lunas'&&<TransferDetails simulator orderId={order.id} payment={order.payment}/>}
   {automatic&&order.payment.status==='Menunggu transfer'&&<p>Setelah membayar, kembali ke halaman ini. Nota diperbarui otomatis setelah pembayaran terverifikasi.</p>}
   {automatic&&order.payment.status==='Kedaluwarsa'&&<button disabled={busy} onClick={()=>act('invoice',order.payment?.bank)}>Buat tagihan baru</button>}</>:!paying?(order.reason&&<p>{order.reason}</p>):<section className="payment-picker"><h2>Pilih metode pembayaran</h2><p>Pembayaran ini simulasi. Untuk virtual account, gunakan simulator bank.</p><div className="receipt-methods">{methods.map(bank=><button disabled={busy} key={bank} onClick={()=>act('invoice',bank)}><PaymentLogo method={bank}/>{['BNI','BCA','BRI','Mandiri'].includes(bank)&&<small>{bank==='Mandiri'?'Mandiri Bill':'Virtual account'}</small>}</button>)}</div>{methods.length>0&&order.total<10000&&<p>Virtual account BCA tersedia mulai Rp10.000.</p>}{!methods.length&&<p>Midtrans Sandbox belum tersedia.</p>}</section>}
 {order.payment&&!order.payment.sandbox&&order.payment.status==='Menunggu transfer'&&<p>Tagihan lama. Hubungi mitra untuk memeriksa atau menutup tagihan.</p>}
 {order.payment?.reviewNote&&<p role="status"><strong>Periksa kembali transfermu</strong><br/>{order.payment.reviewNote}</p>}
 {order.weightStatus==='pending'&&<section className="booking-cart cost-breakdown" aria-label="Perubahan biaya"><h2>Hasil penimbangan</h2>
   <div><span>Total awal</span><b>{rupiah(order.estimatedTotal)}</b></div><div><span>Total setelah ditimbang</span><b>{rupiah(order.proposedTotal)}</b></div>
   <div className="cost-total"><strong>{order.proposedTotal>=order.estimatedTotal?'Tambahan':'Pengurangan'}</strong><strong>{rupiah(Math.abs(order.proposedTotal-order.estimatedTotal))}</strong></div>
   <div className="receipt-actions"><button disabled={busy} onClick={()=>act('approve',undefined,order.proposedTotal)}>Setujui total baru</button><button disabled={busy} onClick={()=>act('decline',undefined,order.proposedTotal)}>Tolak perubahan</button></div></section>}
 {order.balance&&<p><strong>{order.balance.amount<0?'Pengembalian dana':'Tambahan pembayaran'} · {rupiah(Math.abs(order.balance.amount))}</strong><br/>{order.balance.closedAt?'Diselesaikan · '+order.balance.reference:'Menunggu penyelesaian'}</p>}
 {(!order.payment||order.payment.status==='Kedaluwarsa')&&["Menunggu jadwal","Menunggu pembayaran"].includes(order.status)&&<button className="receipt-cancel" disabled={busy} onClick={async()=>{if(await confirmAction('Batalkan pesanan '+order.id+'?', 'Toko tidak akan melanjutkan pesanan ini.', 'Ya, batalkan pesanan'))void act("cancel")}}>Batalkan pesanan</button>}
 <OrderDetails id={id} revision={order.status}/>
 {error&&<p role="alert">{error}</p>}
 {paying?<div className="receipt-actions">{back}</div>:<div className="receipt-actions"><button onClick={()=>window.print()}>Cetak nota</button><a href="#pesanan">Lihat status pesanan</a></div>}
 </section>
}
