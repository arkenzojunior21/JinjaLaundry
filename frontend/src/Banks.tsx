import {useEffect,useState} from 'react';
import {api} from './api';
declare const __RECEIPT_LAN_HOST__:string;
export const banks = ['BNI','BCA','Mandiri'] as const;
export type Bank = typeof banks[number];
export type Destination = {bank:Bank;holder:string;number:string};
export type Payment = Omit<Destination,"bank"> & {bank:Bank|"BRI"|"QRIS"|"GoPay";qr?:string;qrPayload?:string;demo?:boolean} & {provider?:'midtrans';channel?:'gopay'|'bank_transfer'|'echannel';companyCode?:string;sandbox?:boolean;reference?:string;reviewNote?:string;reportedAt?:string;verifiedAt?:string;status:'Menunggu transfer'|'Menunggu verifikasi'|'Lunas'|'Kedaluwarsa';amount:number};
export function PaymentLogo({method}:{method:string}){
 const assets:Record<string,string>={QRIS:'qris.svg',GoPay:'gopay.png',BRI:'bank-bri.png'};
 const src='/images/'+(assets[method]??'bank-'+method.toLowerCase()+'.svg');
 return <img className="payment-logo" width="76" height="29" src={src} alt={method}/>;
}

export function BankLogos(){
 return <div className="bank-logos" aria-label="Metode pembayaran">{[...banks,'QRIS'].map(method=><span key={method}><PaymentLogo method={method}/></span>)}</div>;
}

function ScanCode({payment,orderId}:{payment:Payment;orderId:string}){
 const content=payment.qrPayload;
 const [sameDevice,setSameDevice]=useState('');
 const [image,setImage]=useState(''),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
   let active=true;
   setFailed(false);setImage('');setSameDevice('');
   async function generate(){
     let payload=content;
     if(payment.channel==='gopay'){
       const link=await api<{origin:string|null;path:string}>('/api/orders/'+encodeURIComponent(orderId)+'/simulasi-qris','POST');
       if(!active)return;
       setSameDevice(link.path);
       const url=new URL(link.path,link.origin||location.origin);
       if(!link.origin&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&__RECEIPT_LAN_HOST__)url.hostname=__RECEIPT_LAN_HOST__;
       if(['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('Alamat belum dapat diakses HP');
       payload=url.href;
     }
     if(!payload||!active)return;
     const qr=await import('qrcode');
     const src=await qr.toDataURL(payload,{width:600,margin:4,errorCorrectionLevel:'M'});
     if(active)setImage(src);
   }
   void generate().catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[content,payment.channel,orderId,attempt]);
 const [remoteError,setRemoteError]=useState('');
 const useRemote=!!payment.qr && remoteError!==payment.qr;
 const src=useRemote?payment.qr:image;
 return <figure className="scan-code">
   <figcaption>{payment.channel==='gopay'?'Bayar dengan kamera HP':payment.sandbox?'QRIS sandbox':'Pindai untuk membayar'}</figcaption>
   {(failed&&!useRemote || (!content&&remoteError&&remoteError===payment.qr))?<p role="alert">Gambar QR gagal dimuat. <button type="button" onClick={()=>{setRemoteError('');setAttempt(a=>a+1)}}>Muat ulang QR</button></p>:
    src?<img key={attempt} className="scan-image" width="300" alt={payment.channel==='gopay'?'Kode QR simulasi pesanan':'Kode QRIS pembayaran'} src={src} onError={()=>useRemote?setRemoteError(src):setFailed(true)}/>:<p role="status">Menyiapkan kode pembayaran…</p>}
   {payment.channel==='gopay'?<small>Pindai dengan kamera HP, buka tautannya, lalu tekan “Bayar (simulasi)” dan konfirmasi di Midtrans Sandbox. Untuk demo lokal, gunakan Wi-Fi yang sama.</small>:
    <small>{payment.sandbox?'Gunakan simulator pembayaran Midtrans.':'Pindai melalui aplikasi pembayaran atau pilih screenshot QR dari galeri. Cocokkan penerima dan nominal sebelum membayar.'}</small>}
   {sameDevice&&<a className="scan-save" href={sameDevice}>Bayar di perangkat ini</a>}
   {!payment.demo&&src&&!failed&&<a className="scan-save" href={src} download={useRemote?undefined:orderId+'.png'} target={useRemote?'_blank':undefined} rel="noopener noreferrer">{useRemote?'Buka gambar QR':'Simpan gambar QR'}</a>}
 </figure>;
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
   }catch{setOpening(false);setFeedback('Simulator belum dapat dibuka. Coba lagi.')}
 }
 return <div className="transfer-details">
   <div className="transfer-heading"><PaymentLogo method={payment.bank}/><strong>{payment.status}</strong></div>
   {qris&&payment.sandbox&&payment.status==='Menunggu transfer'&&(payment.channel!=='gopay'||simulator)&&<ScanCode payment={payment} orderId={orderId}/>}
   {simulator&&payment.bank==='GoPay'&&payment.status==='Menunggu transfer'&&<button disabled={opening} onClick={openWallet}>Lanjut ke GoPay Sandbox</button>}
   {payment.demo&&!qris&&<p>Simulasi demo · jangan kirim uang.</p>}
   <dl className="transfer-facts"><div><dt>Penerima</dt><dd>{payment.holder}</dd></div>
   {mandiri&&payment.companyCode&&<div><dt>Kode perusahaan</dt><dd>{payment.companyCode}</dd></div>}
   {payment.sandbox&&payment.number&&<div><dt>{mandiri?'Nomor pembayaran':virtual?'Nomor virtual account':'Nomor rekening'}</dt><dd>{payment.number}</dd></div>}
   <div><dt>Nominal tagihan</dt><dd>{new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(payment.amount)}</dd></div></dl>
   {virtual&&payment.status==='Menunggu transfer'&&simulator&&(payment.number?<div className="receipt-actions">
     <button onClick={async()=>{try{await navigator.clipboard.writeText(payment.number);setFeedback('Nomor VA disalin.')}catch{setFeedback('Pilih dan salin nomor VA di atas.')}}}>{mandiri?'Salin nomor pembayaran':'Salin nomor VA'}</button>
     <a target="_blank" rel="noopener noreferrer" href={'https://simulator.sandbox.midtrans.com'+simulatorPath}>Buka simulator {payment.bank}</a>
   </div>:<p role="status">Menyiapkan nomor VA…</p>)}
   {feedback&&<p role="status">{feedback}</p>}
 </div>;
}
