import {useEffect,useState} from 'react';
export const banks = ['BNI','BCA','Mandiri'] as const;
export type Bank = typeof banks[number];
export type Destination = {bank:Bank;holder:string;number:string};
export type Payment = Omit<Destination,"bank"> & {bank:Bank|"QRIS";qr?:string;qrPayload?:string;demo?:boolean} & {provider?:'midtrans';sandbox?:boolean;reference?:string;reviewNote?:string;reportedAt?:string;verifiedAt?:string;status:'Menunggu transfer'|'Menunggu verifikasi'|'Lunas'|'Kedaluwarsa';amount:number};
export function PaymentLogo({method}:{method:string}){
 const src=method==='QRIS'?'/images/qris.svg':'/images/bank-'+method.toLowerCase()+'.svg';
 return <img className="payment-logo" width="76" height="29" src={src} alt={method}/>;
}

export function BankLogos(){
 return <div className="bank-logos" aria-label="Metode pembayaran">{[...banks,'QRIS'].map(method=><span key={method}><PaymentLogo method={method}/></span>)}</div>;
}

function ScanCode({payment,orderId}:{payment:Payment;orderId:string}){
 const content=payment.demo?'DEMO JINJA | '+orderId+' | IDR '+payment.amount:payment.qrPayload;
 const [image,setImage]=useState(''),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
   let active=true;
   setFailed(false);setImage('');
   if(content) import('qrcode').then(qr=>qr.toDataURL(content,{width:600,margin:4,errorCorrectionLevel:'M'}))
     .then(url=>{if(active)setImage(url)}).catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[content,payment.qr,attempt]);
 const [remoteError,setRemoteError]=useState('');
 const useRemote=!!payment.qr && remoteError!==payment.qr;
 const src=useRemote?payment.qr:image;
 return <figure className="scan-code">
   <figcaption>{payment.demo?'QR simulasi':payment.sandbox?'QRIS sandbox':'Pindai untuk membayar'}</figcaption>
   {(failed&&!useRemote || (!content&&remoteError&&remoteError===payment.qr))?<p role="alert">Gambar QR gagal dimuat. <button type="button" onClick={()=>{setRemoteError('');setAttempt(a=>a+1)}}>Muat ulang QR</button></p>:
    src?<img key={attempt} className="scan-image" width="300" alt={payment.demo?'Kode QR simulasi pesanan':'Kode QRIS pembayaran'} src={src} onError={()=>useRemote?setRemoteError(src):setFailed(true)}/>:<p role="status">Menyiapkan kode pembayaran…</p>}
   {payment.demo?<small>Pindai dengan kamera HP untuk membaca nomor pesanan dan nominal uji. Simulasi ini tanpa transfer dana.</small>:
    <small>{payment.sandbox?'Gunakan simulator pembayaran Midtrans.':'Pindai melalui aplikasi pembayaran atau pilih screenshot QR dari galeri. Cocokkan penerima dan nominal sebelum membayar.'}</small>}
   {src&&!failed&&<a className="scan-save" href={src} download={useRemote?undefined:orderId+'.png'} target={useRemote?'_blank':undefined} rel="noopener noreferrer">{useRemote?'Buka gambar QR':'Simpan gambar QR'}</a>}
 </figure>;
}

export function TransferDetails({payment,orderId}:{payment:Payment;orderId:string}){
 const qris=payment.bank==='QRIS';
 return <div className="transfer-details">
   <div className="transfer-heading"><PaymentLogo method={payment.bank}/><strong>{payment.status}</strong></div>
   {qris&&payment.status==='Menunggu transfer'&&<ScanCode payment={payment} orderId={orderId}/>}
   {payment.demo&&!qris&&<p>Simulasi demo · jangan kirim uang.</p>}
   <dl className="transfer-facts"><div><dt>Penerima</dt><dd>{payment.holder}</dd></div>
   {payment.number&&<div><dt>Nomor rekening</dt><dd>{payment.number}</dd></div>}
   <div><dt>Nominal tagihan</dt><dd>{new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(payment.amount)}</dd></div></dl>
 </div>;
}
