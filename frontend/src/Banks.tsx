import {useEffect,useState} from 'react';
import {api} from './api';
// localhost dari ponsel menunjuk ponsel itu sendiri. Untuk akses lintas perangkat, gunakan alamat komputer yang dapat dijangkau.
const loopback=['localhost','127.0.0.1','[::1]'];
export const banks = ['BNI','BCA','Mandiri'] as const;
export type Bank = typeof banks[number];
export type Destination = {bank:Bank;holder:string;number:string};
export type Payment = Omit<Destination,"bank"> & {bank:Bank|"BRI"|"QRIS"|"GoPay"|"Bayar di tempat";qr?:string;qrPayload?:string;demo?:boolean} & {provider?:'midtrans';expiresAt?:string;channel?:'gopay'|'bank_transfer'|'echannel';companyCode?:string;sandbox?:boolean;reference?:string;reviewNote?:string;reportedAt?:string;verifiedAt?:string;status:'Menunggu pembayaran tunai'|'Menunggu transfer'|'Menunggu verifikasi'|'Lunas'|'Kedaluwarsa';amount:number};
// Nama metode menentukan nama berkas logo. Cek pemetaan khusus sebelum mengganti aset bank.
export function PaymentLogo({method}:{method:string}){
 if(method==='Bayar di tempat')return <span>{method}</span>;
 const assets:Record<string,string>={QRIS:'qris.svg',GoPay:'gopay.png',BRI:'bank-bri.png'};
 const src='/images/'+(assets[method]??'bank-'+method.toLowerCase()+'.svg');
 return <img className="payment-logo" width="76" height="29" src={src} alt={method}/>;
}

export function BankLogos(){
 return <div className="bank-logos" aria-label="Metode pembayaran">{[...banks,'QRIS'].map(method=><span key={method}><PaymentLogo method={method}/></span>)}</div>;
}

// ScanCode menyiapkan isi QR dan gambar yang akan dipindai. Perubahan alamat terjadi sebelum gambar dibuat.
function ScanCode({payment,orderId}:{payment:Payment;orderId:string}){
 const content=payment.qrPayload;
 const [sameDevice,setSameDevice]=useState('');
 const [hosts,setHosts]=useState<string[]|null>(null);
 const [selectedHost,setSelectedHost]=useState('');
 const [localPath,setLocalPath]=useState('');
 // Satu alamat bisa dipilih otomatis. Jika ada beberapa antarmuka jaringan, gunakan pilihan pengguna.
 const currentHost=hosts?.length===1?hosts[0]:hosts?.find(host=>host===selectedHost);
 const [payload,setPayload]=useState('');
 const [image,setImage]=useState(''),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
   let active=true;
   setFailed(false);setSameDevice('');setLocalPath('');setPayload('');setHosts(null);
   // Hanya jalur simulasi GoPay yang meminta tautan dari API. Metode lain memakai isi QR yang diberikan.
   if(payment.channel!=='gopay'){setPayload(content||'');return}
   api<{origin:string|null;path:string}>('/api/orders/'+encodeURIComponent(orderId)+'/simulasi-qris','POST')
     .then(link=>{
       if(!active)return;
       setSameDevice(link.path);
       const url=new URL(link.path,link.origin||location.origin);
       if(!link.origin&&loopback.includes(url.hostname))setLocalPath(link.path);
       else if(loopback.includes(url.hostname))setFailed(true);
       else setPayload(url.href);
     }).catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[content,payment.channel,orderId,attempt]);

 useEffect(()=>{
   if(!localPath)return;
   let active=true,busy=false;
   async function refresh(){
     if(document.hidden||busy)return;
     busy=true;
     try{
       const response=await fetch('/__jinja/receipt-lan',{cache:'no-store'});
       if(!response.ok)throw new Error();
       const addresses:string[]=await response.json();
       if(active)setHosts(addresses);
     }catch{if(active)setHosts([])}
     finally{busy=false}
   }
   void refresh();
   const timer=window.setInterval(refresh,5000);
   document.addEventListener('visibilitychange',refresh);
   window.addEventListener('online',refresh);
   return ()=>{
     active=false;clearInterval(timer);
     document.removeEventListener('visibilitychange',refresh);
     window.removeEventListener('online',refresh);
   };
 },[localPath]);

 const localUrl=new URL(localPath,location.origin);
 if(currentHost)localUrl.hostname=currentHost;
 const qrValue=localPath?(currentHost?localUrl.href:''):payload;
 useEffect(()=>{
   let active=true;
   setImage('');
   if(!qrValue)return;
   setFailed(false);
   import('qrcode').then(qr=>qr.toDataURL(qrValue,{width:600,margin:4,errorCorrectionLevel:'M'}))
     .then(src=>{if(active)setImage(src)}).catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[qrValue,attempt]);
 const [remoteError,setRemoteError]=useState('');
 const useRemote=payment.channel!=='gopay'&&!!payment.qr && remoteError!==payment.qr;
 const src=useRemote?payment.qr:image;
 return <figure className="scan-code">
   <figcaption>{payment.channel==='gopay'?'Bayar dengan kamera HP':payment.sandbox?'Kode QRIS': 'Pindai untuk membayar'}</figcaption>
   {localPath&&hosts&&hosts.length>1&&<label>Jaringan untuk HP<select value={currentHost||''} onChange={e=>setSelectedHost(e.target.value)}>
     <option value="">Pilih IP laptop yang satu jaringan dengan HP</option>
     {hosts.map(host=><option key={host}>{host}</option>)}
   </select></label>}
   {localPath&&hosts&&!currentHost?<p role="status">{hosts.length?'Pilih jaringan untuk membuat QR.':'IP jaringan belum ditemukan. Sambungkan laptop ke Wi-Fi atau Ethernet, atau bayar di perangkat ini.'}</p>:
    (failed&&!useRemote || (!content&&remoteError&&remoteError===payment.qr))?<p role="alert">Gambar QR gagal dimuat. <button type="button" onClick={()=>{setRemoteError('');setAttempt(a=>a+1)}}>Muat ulang QR</button></p>:
    src?<img key={attempt} className="scan-image" width="300" alt={payment.channel==='gopay'?'Kode QR pesanan':'Kode QRIS pembayaran'} src={src} onError={()=>useRemote?setRemoteError(src):setFailed(true)}/>:<p role="status">Menyiapkan kode pembayaran…</p>}
   {localPath&&currentHost&&<small>Alamat QR · {localUrl.host}</small>}
   {payment.channel==='gopay'?<small>Pindai dengan kamera HP, buka tautannya, lalu tekan “Bayar” dan konfirmasi di Midtrans. Jika tautan memakai alamat lokal, hubungkan HP dan laptop ke jaringan yang sama.</small>:
    <small>{payment.sandbox?'Gunakan halaman pembayaran Midtrans.':'Pindai melalui aplikasi pembayaran atau pilih screenshot QR dari galeri. Cocokkan penerima dan nominal sebelum membayar.'}</small>}
   {sameDevice&&<a className="scan-save" href={sameDevice}>Bayar di perangkat ini</a>}
   {!payment.demo&&src&&!failed&&<a className="scan-save" href={src} download={useRemote?undefined:orderId+'.png'} target={useRemote?'_blank':undefined} rel="noopener noreferrer">{useRemote?'Buka gambar QR':'Simpan gambar QR'}</a>}
 </figure>;
}

function PaymentCountdown({expiresAt}:{expiresAt:string}){
 const [now,setNow]=useState(Date.now);
 const remaining=Math.ceil((Date.parse(expiresAt)-now)/1000);
 const ticking=remaining>0;
 useEffect(()=>{
   if(!ticking)return;
   const timer=window.setInterval(()=>setNow(Date.now()),1000);
   return ()=>window.clearInterval(timer);
 },[ticking]);
 if(!Number.isFinite(remaining))return null;
 if(!ticking)return <p role="status">Waktu pembayaran habis. Tunggu konfirmasi Midtrans sebelum membuat tagihan baru.</p>;
 const units=[Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60];
 return <p>Batas pembayaran <time dateTime={expiresAt}>{new Date(expiresAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</time>
   {' · '}<strong role="timer">{units.map(v=>String(v).padStart(2,'0')).join(':')}</strong></p>;
}

export function TransferDetails({payment,orderId,simulator=false}:{payment:Payment;orderId:string;simulator?:boolean}){
 const qris=payment.bank==='QRIS';
 const [feedback,setFeedback]=useState(''),[opening,setOpening]=useState(false);
 const mandiri=payment.channel==='echannel',virtual=payment.channel==='bank_transfer'||mandiri;
 const simulatorPath=mandiri||payment.bank==='BRI'?'/openapi/va/index?bank='+payment.bank.toLowerCase():'/'+payment.bank.toLowerCase()+'/va/index';
 async function openWallet(){
   setOpening(true);setFeedback('');
   try{
     const link=await api<{path:string}>('/api/orders/'+encodeURIComponent(orderId)+'/simulasi-qris','POST');
     const form=document.createElement('form');form.method='POST';form.enctype='text/plain';form.action=link.path;
     document.body.append(form);form.submit();form.remove();
   }catch{setOpening(false);setFeedback('Halaman pembayaran belum dapat dibuka. Coba lagi.')}
 }
 return <div className="transfer-details">
   <div className="transfer-heading"><PaymentLogo method={payment.bank}/><strong>{payment.status}</strong></div>
   {payment.sandbox&&payment.status==='Menunggu transfer'&&<p className="sandbox-warning">Gunakan tautan pada nota. Jangan transfer dari rekening pribadi.</p>}
   {payment.expiresAt&&payment.status==='Menunggu transfer'&&<PaymentCountdown expiresAt={payment.expiresAt}/>}
   {qris&&payment.sandbox&&payment.status==='Menunggu transfer'&&(payment.channel!=='gopay'||simulator)&&<ScanCode payment={payment} orderId={orderId}/>}
   {simulator&&payment.bank==='GoPay'&&payment.status==='Menunggu transfer'&&<button disabled={opening} onClick={openWallet}>Lanjut ke GoPay</button>}
   {payment.demo&&!qris&&<p>Jangan transfer dari rekening pribadi.</p>}
   <dl className="transfer-facts"><div><dt>Penerima</dt><dd>{payment.holder==='Midtrans Sandbox'?'Midtrans':payment.demo?payment.holder.replace(/^Simulasi /,''):payment.holder}</dd></div>
   {mandiri&&payment.companyCode&&<div><dt>Kode perusahaan</dt><dd>{payment.companyCode}</dd></div>}
   {payment.sandbox&&payment.number&&<div><dt>{mandiri?'Nomor pembayaran':virtual?'Nomor virtual account':'Nomor rekening'}</dt><dd>{payment.number}</dd></div>}
   <div><dt>Nominal tagihan</dt><dd>{new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(payment.amount)}</dd></div></dl>
   {virtual&&payment.status==='Menunggu transfer'&&simulator&&(payment.number?<div className="receipt-actions">
     <button onClick={async()=>{try{await navigator.clipboard.writeText(payment.number);setFeedback('Nomor VA disalin.')}catch{setFeedback('Pilih dan salin nomor VA di atas.')}}}>{mandiri?'Salin nomor pembayaran':'Salin nomor VA'}</button>
     <a target="_blank" rel="noopener noreferrer" href={'https://simulator.sandbox.midtrans.com'+simulatorPath}>Buka halaman {payment.bank}</a>
   </div>:<p role="status">Menyiapkan nomor VA…</p>)}
   {feedback&&<p role="status">{feedback}</p>}
 </div>;
}
