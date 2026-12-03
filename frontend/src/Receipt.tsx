import {useEffect,useState} from 'react';
import {api,errorText,rupiah,type Shop,type Order} from './api';
import './receipt.css';
import {banks,TransferDetails} from './Banks';

export function Receipt({id,shops,demoMode}:{demoMode:boolean;id:string;shops:Shop[]}){
 const [order,setOrder]=useState<Order|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [phoneCode,setPhoneCode]=useState('');
 const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const [share,setShare]=useState('');
 const path='/api/orders/'+encodeURIComponent(id);
 useEffect(()=>{
   let active=true;
   const refresh=()=>{void api<Order>(path).then(result=>{if(active)setOrder(result)}).catch(e=>{if(active)setError(errorText(e))})};
   refresh();
   return ()=>{active=false};
 },[path]);
 useEffect(()=>{
   const auto=order?.payment?.provider==='midtrans' && order.payment.status==='Menunggu transfer';
   if(!auto && order?.payment?.status!=='Menunggu verifikasi')return;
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
 },[path,order?.payment?.provider,order?.payment?.status]);
 async function act(action:string,bank?:string){
   setBusy(true);setError('');
   try{setOrder(await api<Order>(path+'/action','POST',{action,bank}))}catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 if(!order)return <p role="status">{error||'Memuat pembayaran…'}</p>;
 const shop=shops.find(s=>s.id===order.shopId);
 const methods:string[]=(shop?.accounts||[]).map(a=>a.bank);
 if(shop?.qris||shop?.automaticQris)methods.push('QRIS');
 const demo=demoMode&&shop&&!methods.length&&/^[1-8]$/.test(shop.id);
 if(demo)methods.push(...banks,'QRIS');
 const paying=order.status==='Menunggu pembayaran';
 const automatic=order.payment?.provider==='midtrans';
 const paid=order.payment?.status==='Lunas'?order.payment.amount:0;
 return <section className="receipt panel">
 <header><img width="44" src="/images/jinja-mark.svg" alt="JINJA"/><div><h1>{paying?'Pembayaran':'Nota pesanan'}</h1><strong>{order.shopName}</strong></div></header>
 <div className="payment-outcome" role="status">
   {order.payment?.status==='Menunggu verifikasi'?<><strong>Toko sedang memeriksa transfermu</strong><p>Konfirmasi sudah terkirim. Simpan nota ini dan tunggu hasil verifikasi. Kamu tidak perlu membayar lagi.</p></>:
    order.payment?.status==='Lunas'?<><strong>Pembayaran {rupiah(order.payment.amount)} sudah terverifikasi</strong><p>{order.status==='Menunggu konfirmasi'?'Menunggu toko menerima pesananmu.':'Pantau progres cucian melalui Pesanan saya.'}</p></>:
    <><span>{order.payment?'Jumlah transfer':'Bayar sekarang'}</span><strong>{rupiah(order.payment?.amount??order.total)}</strong></>}
 </div>
 <p className="receipt-meta">{order.id} · {new Date(order.createdAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB<br/>{order.customerName}</p>
 <p className="receipt-state">Status pesanan <strong>{order.status}</strong></p>
 {order.payment?<><TransferDetails payment={order.payment}/>
   {automatic&&order.payment.status==='Menunggu transfer'&&<p>Pindai QR dengan aplikasi pembayaran, atau pilih tangkapan layar QR dari galeri jika aplikasi mendukungnya. Setelah membayar, kembali ke halaman ini untuk melihat nota.</p>}
   {automatic&&order.payment.status==='Kedaluwarsa'&&<button disabled={busy} onClick={()=>act('invoice','QRIS')}>Buat QRIS baru</button>}</>:<><h2>Pilih metode pembayaran</h2>{demo&&<p>Simulasi toko demo. Jangan mengirim uang.</p>}<div className="receipt-methods">{methods.map(bank=><button disabled={busy} key={bank} onClick={()=>act('invoice',bank)}>{bank==='QRIS'?bank:<img width="66" height="28" style={{objectFit:'contain'}} src={'/images/bank-'+bank.toLowerCase()+'.svg'} alt={bank}/>}</button>)}</div>{!methods.length&&<p>Mitra belum mengatur rekening atau QRIS toko.</p>}</>}
 {!automatic&&order.payment?.status==='Menunggu transfer'&&<button className="primary" disabled={busy} onClick={()=>act('transferred')}>{order.payment.demo?'Simulasikan pembayaran':'Saya sudah membayar'}</button>}
 {order.payment?.reviewNote&&<p role="status"><strong>Periksa kembali transfermu</strong><br/>{order.payment.reviewNote}</p>}
 {order.balance&&<p><strong>{order.balance.amount<0?'Pengembalian dana':'Tambahan pembayaran'} · {rupiah(Math.abs(order.balance.amount))}</strong><br/>{order.balance.closedAt?'Diselesaikan · '+order.balance.reference:'Menunggu penyelesaian'}</p>}
 <details className="receipt-lines" key={paying?'pay':'receipt'} open={!paying}><summary>Rincian cucian · {order.items.length} layanan</summary>
 {order.items.map(item=><div className="line" key={item.serviceId}><span>{item.name}<small>{item.quantity} {item.unit} × {rupiah(item.price)}</small></span><b>{rupiah(Math.round(item.quantity*item.price))}</b></div>)}
 <div className="line"><strong>Total awal</strong><b>{rupiah(order.estimatedTotal)}</b></div>
 {!order.balance&&order.total!==order.estimatedTotal&&<p>Total setelah timbang: {rupiah(order.total)} · {paid>order.total?'Kelebihan bayar':'Kekurangan bayar'} {rupiah(Math.abs(order.total-paid))}. Selesaikan selisih dengan mitra di toko.</p>}
 </details>
 {!loopback&&<details className="receipt-phone" onToggle={async e=>{
   if(!e.currentTarget.open || phoneCode)return;
   try {
     const qr=await import('qrcode');
     setPhoneCode(await qr.toDataURL(location.href,{width:190,margin:4}));
   } catch {setError('Kode tautan belum dapat dibuat. Gunakan Bagikan tautan nota.')}
 }}><summary>Buka nota di HP</summary><p>Pindai dengan kamera HP, lalu masuk dengan akun pemesan. Kode ini membuka halaman nota.</p>
 {phoneCode&&<img width="190" height="190" src={phoneCode} alt="Kode tautan ke halaman nota"/>}</details>}
 <div className="receipt-actions"><button type="button" onClick={async()=>{
   try {
     if(navigator.share) await navigator.share({title:'Nota JINJA Laundry',url:location.href});
     else {await navigator.clipboard.writeText(location.href);setShare('Tautan disalin. Buka di HP dan masuk dengan akun pemesan.')}
   } catch(e){if(!(e instanceof DOMException && e.name==='AbortError'))setShare(location.href)}
 }}>Bagikan tautan nota</button>{share&&<small role="status">{share}</small>}</div>
 {error&&<p role="alert">{error}</p>}
 {!paying&&<div className="receipt-actions"><button onClick={()=>window.print()}>Cetak nota</button><a href="#pesanan">Lihat status pesanan</a></div>}
 </section>
}
