import {useState} from 'react';
import {CircleCheck, CircleX, Clock3, Copy, Loader, PackageCheck, Wallet} from 'lucide-react';
import type {Order} from './api';

const createdDate=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'});

export function CustomerOrderHeader({order}:{order:Order}){
 const [copyState,setCopyState]=useState<'idle'|'copied'|'failed'>('idle');
 const {status,id}=order;
 const step=status==='Diproses' ? order.production?.at(-1)?.step : undefined;
 const closed=status==='Ditolak'||status==='Dibatalkan';
 const waiting=status==='Menunggu pembayaran';
 const Icon=closed?CircleX:status==='Selesai'?CircleCheck:waiting?Wallet:status==='Diproses'?Loader:
   ['Siap diambil','Sudah diserahkan'].includes(status)?PackageCheck:Clock3;
 async function copyId(){
   try{await navigator.clipboard.writeText(id);setCopyState('copied')}
   catch{setCopyState('failed')}
 }
 return <header className="ordered-head">
   <div className="order-heading">
    <h2 id={'order-title-'+id}>{order.shopName}</h2>
    <div className="order-stage"><span>Status</span>
     <strong className="ordered-status pill" data-tone={closed?'cancelled':status==='Selesai'?'done':waiting?'payment':'active'}>
       <Icon size={18} aria-hidden="true"/>{step ? status+' · '+step : status}
     </strong>
    </div>
    {order.statusNote?.status===status&&<p className="order-status-note"><strong>Catatan toko</strong> {order.statusNote.text}</p>}
   </div>
   <div className="ordered-reference">
     <time dateTime={order.updatedAt??order.createdAt}>{order.updatedAt&&Date.parse(order.updatedAt)>Date.parse(order.createdAt)?'Diperbarui':'Dibuat'} {createdDate.format(new Date(order.updatedAt??order.createdAt))} WIB</time>
     <div className="order-id-line"><span>ID pesanan</span> <code>{id}</code>
       <button type="button" aria-label={'Salin ID pesanan '+id} onClick={copyId}><Copy size={14} aria-hidden="true"/>Salin</button>
     </div>
     <small role="status">{copyState==='copied'?'ID pesanan disalin.':copyState==='failed'?'Pilih nomor ID lalu salin secara manual.':''}</small>
   </div>
 </header>;
}
