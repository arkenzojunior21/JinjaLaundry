import {VisitChange} from './VisitChange';
import {VisitTime} from './ScheduleFields';
import {ArrowLeft,Banknote,ChevronRight} from 'lucide-react';
import {confirmAction} from './confirmAction';
import {OrderDetails} from './OrderDetails';
import {DeliveryInfo} from './DeliveryInfo';
import {useEffect,useState} from 'react';
import {api,errorText,rupiah,type Shop,type Order} from './api';
import './receipt.css';
import {TransferDetails,PaymentLogo} from './Banks';


type Adjustment={amount:number;progress?:{phase:string;note:string;at:string}[];openedAt?:string;closedAt?:string;reference?:string;reason?:string;refundId?:string};
type ReceiptOrder=Order & {adjustmentHistory?:Adjustment[];balance?:Adjustment};
function BalanceHistory({order}:{order:ReceiptOrder}){
 const rows=[...(order.adjustmentHistory??[]),...(order.balance?[order.balance]:[])];
 if(!rows.length)return null;
 const when=(at:string)=>new Date(at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';
 return <section className="balance-history">
   <h2>Riwayat selisih dan refund</h2>
   {order.payment?.sandbox&&<p>Pencatatan penyelesaian tidak memindahkan uang.</p>}
   <ol>{rows.map((entry,i)=><li key={i}>
     <strong>{entry.amount<0?'Pengembalian dana':'Tambahan pembayaran'} · {rupiah(Math.abs(entry.amount))}</strong>
     <p>{entry.reason||((order.status==='Ditolak'||order.status==='Dibatalkan')?'Pesanan '+order.status.toLowerCase():'Penyesuaian hasil timbang')}
       {entry.openedAt&&' · '+when(entry.openedAt)}</p>
     {entry.progress?.map((step,n)=><p key={n}>{when(step.at)} · {step.phase} · {step.note}</p>)}
     <p>{entry.closedAt?'Diselesaikan · '+when(entry.closedAt)+(entry.reference?' · '+entry.reference:''):'Menunggu penyelesaian'}</p>
   </li>)}</ol>
 </section>;
}

// Nota dibuka berdasarkan id dari URL. Gunakan respons server untuk menampilkan jumlah dan status yang berlaku.
export function Receipt({id,shops}:{demoMode:boolean;id:string;shops:Shop[]}){
 const [order,setOrder]=useState<ReceiptOrder|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 const [reason,setReason]=useState('');
 const pendingKey='jinja-checkout-pending:'+id;
 const [checkout,setCheckout]=useState(()=>{try{return sessionStorage.getItem(pendingKey)==='1'}catch{return false}});
 function showReceipt(){
   try{sessionStorage.removeItem(pendingKey)}catch{/* Tab tanpa penyimpanan. */}
   setCheckout(false);
 }
 const path='/api/orders/'+encodeURIComponent(id);
 useEffect(()=>{
   let active=true;
   const refresh=()=>{void api<ReceiptOrder>(path).then(result=>{if(active)setOrder(result)}).catch(e=>{if(active)setError(errorText(e))})};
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
       const updated=auto?await api<ReceiptOrder>(path+'/action','POST',{action:'sync-qris'}):await api<ReceiptOrder>(path);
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
     const updated=await api<ReceiptOrder>(path+'/action','POST',{action,bank,proposedTotal,reason:action==='cancel'?reason:undefined});
     if(action==='invoice'&&bank!=='Bayar di tempat'){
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
 const cashMethod='Bayar di tempat';
 const cashTiming=order.delivery?'saat kurir mengantarkan cucian':'saat mengambil cucian di toko';
 const groups=[
   {title:'Tunai',options:methods.filter(m=>m===cashMethod)},
   {title:'QR dan dompet digital',options:methods.filter(m=>['QRIS','GoPay'].includes(m))},
   {title:'Pembayaran bank',options:methods.filter(m=>![cashMethod,'QRIS','GoPay'].includes(m))}
 ];
 async function chooseMethod(method:string){
   if(!order)return;
   const instructions=method===cashMethod
     ? 'Bayar tunai '+cashTiming+'. Periksa total akhir pada nota sebelum menyerahkan uang.'
     : (method==='QRIS'?'Pindai kode QR pada nota.':method==='GoPay'?'Buka GoPay melalui tautan pada nota.':'Gunakan nomor pembayaran '+method+' yang muncul pada nota.')+' Pembayaran online ini menggunakan simulasi. Jangan kirim uang dari rekening atau dompet pribadi.';
   const detail='Total pada nota saat ini '+rupiah(order.total)+'. '+instructions;
   if(await confirmAction('Gunakan '+method+'?',detail,'Konfirmasi pilihan','primary'))await act('invoice',method);
 }
 const expired=automatic&&payment?.status==='Kedaluwarsa'&&!['Ditolak','Dibatalkan'].includes(order.status);
 if(checkout && payment?.status==='Lunas' && !['Dibatalkan','Ditolak','Selesai','Sudah diserahkan'].includes(order.status))return <section className="receipt panel payment-success">{back}
   <h1>Selamat, pembayaran berhasil!</h1>
   <p>{order.shopName} · {rupiah(payment.amount)} melalui {payment.bank}.</p>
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
 {order.voucher&&<p>Tarif layanan sudah termasuk potongan {order.voucher}.</p>}
 <dl className="invoice-totals">{order.delivery&&<><div><dt>Subtotal cucian</dt><dd>{rupiah(order.total-order.delivery.fee)}</dd></div><div><dt>Ongkir pulang-pergi</dt><dd>{rupiah(order.delivery.fee)}</dd></div></>}
 <div><dt>{order.items.some(i=>i.unit==='kg')&&order.weightStatus!=='approved'?'Estimasi total':'Total pesanan'}</dt><dd>{rupiah(order.total)}</dd></div></dl>
 <dl className="invoice-status">
 <div><dt>Pembayaran</dt><dd>{payment?.status??'Belum dibayar'}{payment&&' · '+payment.bank}</dd></div>
 {paid>0&&<div><dt>Jumlah dibayar</dt><dd>{rupiah(paid)}</dd></div>}
 <div><dt>Serah terima</dt><dd>{order.delivery?'Jemput & antar':'Antar sendiri'}</dd></div>
 <div><dt>Status pesanan</dt><dd role="status" className="order-progress">{statusLabel[order.status]??order.status}</dd></div>
 </dl>
 {order.status==='Menunggu konfirmasi'&&!payment&&<p role="status">Menunggu persetujuan toko. Pilihan pembayaran muncul setelah pesanan diterima.</p>}
 {order.delivery&&<DeliveryInfo delivery={order.delivery} status={order.status}/>}
 <VisitChange role="customer" order={order} config={shop?.delivery} busy={busy} submit={async(action,fields)=>{
   setBusy(true);setError('');
   try{setOrder(await api<ReceiptOrder>(path+'/action','POST',{action,...fields}))}
   catch(e){setError(errorText(e))}finally{setBusy(false)}
 }}/>
 {order.delivery&&(!payment||expired)&&['Menunggu jadwal','Menunggu pembayaran'].includes(order.status)&&<details>
   <summary>Ajukan perubahan jadwal jemput</summary>
   <form onSubmit={async e=>{
     e.preventDefault();
     const scheduledAt=String(new FormData(e.currentTarget).get('time'))+'+07:00';
     setBusy(true);setError('');
     try{setOrder(await api<Order>('/api/orders/'+id+'/action','POST',{action:'request-reschedule',scheduledAt}))}
     catch(e){setError(errorText(e))}finally{setBusy(false)}
   }}>
     <VisitTime shopId={order.shopId} config={shop?.delivery} label="Tanggal jemput baru"/>
     <p>Jadwal lama dilepas saat permintaan baru tersimpan. Tunggu konfirmasi ulang dari toko.</p>
     <button disabled={busy}>Kirim jadwal baru</button>
   </form></details>}
 {order.reason&&<p>{order.reason}</p>}
 {payment?.status==='Menunggu pembayaran tunai'&&!['Ditolak','Dibatalkan'].includes(order.status)&&<p className="receipt-payment-notice" role="status"><strong>Bayar di tempat sudah dipilih.</strong> Bayar sesuai total akhir {cashTiming}. Petugas akan mencatat pembayaran setelah menerima uang.</p>}
 {payment&&payment.status!=='Lunas'&&payment.status!=='Kedaluwarsa'&&<TransferDetails simulator orderId={order.id} payment={payment}/>}
 {automatic&&payment?.status==='Menunggu transfer'&&<p>Setelah membayar, kembali ke halaman ini. Nota diperbarui otomatis setelah pembayaran terverifikasi.</p>}
 {((paying&&!payment)||expired)&&<section className="payment-picker">
   {expired&&<p role="status">Tagihan {payment.bank} kedaluwarsa. Pilih metode untuk membuat tagihan baru.</p>}
   <h2>Pilih metode pembayaran</h2><p>Pilih metode untuk melihat petunjuk dan mengonfirmasi pilihanmu.</p>
   {groups.filter(group=>group.options.length).map(group=><section key={group.title} className="receipt-method-group" aria-label={group.title}>
     <h3>{group.title}</h3>
     <div className="receipt-methods">{group.options.map(method=><button type="button" aria-label={method} disabled={busy} key={method} onClick={()=>void chooseMethod(method)}>
       {method===cashMethod?<><Banknote aria-hidden="true"/><span>Bayar di tempat</span></>:<PaymentLogo method={method}/>}
       <small>{method===cashMethod?'Saat serah terima':method==='QRIS'?'Pindai QR':method==='GoPay'?'Dompet digital':method==='Mandiri'?'Mandiri Bill':'Virtual account'}</small>
       <ChevronRight aria-hidden="true" size={16}/>
     </button>)}</div>
   </section>)}
   {methods.includes('BNI')&&order.total<10000&&<p>Virtual account BCA tersedia mulai Rp10.000.</p>}
   {!methods.length&&<p>Metode pembayaran belum tersedia.</p>}
 </section>}
 {order.payment&&!order.payment.sandbox&&order.payment.status==='Menunggu transfer'&&<p>Tagihan lama. Hubungi mitra untuk memeriksa atau menutup tagihan.</p>}
 {order.payment?.reviewNote&&<p role="status"><strong>Periksa kembali transfermu</strong><br/>{order.payment.reviewNote}</p>}
 {order.weightStatus==='pending'&&<section className="booking-cart cost-breakdown" aria-label="Perubahan biaya"><h2>Hasil penimbangan</h2>
   <div><span>Total awal</span><b>{rupiah(order.estimatedTotal)}</b></div><div><span>Total setelah ditimbang</span><b>{rupiah(order.proposedTotal)}</b></div>
   <div className="cost-total"><strong>{order.proposedTotal>=order.estimatedTotal?'Tambahan':'Pengurangan'}</strong><strong>{rupiah(Math.abs(order.proposedTotal-order.estimatedTotal))}</strong></div>
   <div className="receipt-actions"><button disabled={busy} onClick={()=>act('approve',undefined,order.proposedTotal)}>Setujui total baru</button><button disabled={busy} onClick={()=>act('decline',undefined,order.proposedTotal)}>Tolak perubahan</button></div></section>}
 <BalanceHistory order={order}/>
 {(!payment||payment.status==='Kedaluwarsa')&&['Menunggu jadwal','Menunggu pembayaran','Menunggu konfirmasi'].includes(order.status)&&
   <form className="cancel-order" onSubmit={async e=>{
     e.preventDefault();
     if(await confirmAction('Batalkan pesanan '+order.id+'?', 'Toko tidak akan melanjutkan pesanan ini.', 'Ya, batalkan pesanan'))void act('cancel');
   }}>
     <label>Alasan pembatalan
       <select required value={reason} onChange={e=>setReason(e.target.value)}>
         <option value="" disabled>Pilih alasan</option>
         {['Jadwal berubah','Pesanan ganda','Rincian pesanan keliru','Kendala pembayaran','Lainnya'].map(item=><option key={item}>{item}</option>)}
       </select>
     </label>
     <button className="receipt-cancel" disabled={busy}>Batalkan pesanan</button>
   </form>}
 {order.statusNote?.status===order.status&&<p className="notice"><strong>Catatan toko</strong> {order.statusNote.text}</p>}
 <OrderDetails id={id} revision={order.status+(order.delivery?.proposal?.id??'')}/>
 {error&&<p role="alert">{error}</p>}
 {paying?<div className="receipt-actions">{back}</div>:<div className="receipt-actions"><button onClick={()=>window.print()}>Cetak nota</button><a href="#pesanan">Lihat status pesanan</a></div>}
 </section>
}
