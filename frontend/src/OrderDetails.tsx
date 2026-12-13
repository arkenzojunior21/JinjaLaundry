import {confirmAction} from './confirmAction';
import {useState} from 'react';
import {api,errorText} from './api';

type Entry={at:string;actor:string;description:string};
// Detail tambahan pada nota memuat riwayat, bantuan, dan pengelolaan tautan untuk pesanan yang dipilih.
export function OrderDetails({id,revision,staff=false,admin=false}:{id:string;revision:string;staff?:boolean;admin?:boolean}){
 const path='/api/orders/'+encodeURIComponent(id);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [link,setLink]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [openCase,setOpenCase]=useState(false);
 async function refresh(){
   // Perubahan riwayat dan informasi pesanan memicu pembaruan tampilan tanpa memuat ulang seluruh situs.
   const [history,order]=await Promise.all([api<Entry[]>(path+'/history'),api<{support?:{open:boolean}}>(path)]);
   setEntries(history);setOpenCase(!!order.support?.open);
 }
 async function run(operation:()=>Promise<void>){
   setBusy(true);setMessage('');
   try{await operation()}catch(e){setMessage(errorText(e))}finally{setBusy(false)}
 }
 return <details onToggle={e=>{if(e.currentTarget.open)void run(refresh)}}>
   <summary>Riwayat, bantuan dan tautan nota</summary><p>Status pesanan · {revision}</p>
   {entries.map((event,i)=><p key={i}><time>{new Date(event.at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</time> · {event.actor} · {event.description}</p>)}
   {!entries.length&&<p>Riwayat terperinci tersedia untuk aktivitas baru.</p>}
   {openCase&&<p>Laporan pelanggan sedang diperiksa.</p>}
   {((staff&&openCase)||(!staff&&!openCase))&&<form onSubmit={e=>{
     e.preventDefault();const form=e.currentTarget,fields=new FormData(form);
     void run(async()=>{await api(path+'/support','POST',{note:fields.get('note'),refund:Number(fields.get('refund')||0)});form.reset();await refresh();setMessage('Pesan tersimpan.')});
   }}><label>{staff?'Tanggapan dan penyelesaian':'Laporkan masalah pesanan'}<textarea name="note" required maxLength={800}/></label>
   {admin&&<label>Refund yang disetujui (Rp, opsional)<input name="refund" type="number" min="1" step="1"/></label>}
   <button disabled={busy}>{staff?'Selesaikan laporan':'Kirim laporan'}</button></form>}
   <button disabled={busy} onClick={()=>void run(async()=>{const result=await api<{path:string;origin:string|null}>(path+'/receipt-link','POST',{});setLink(new URL(result.path,result.origin||location.origin).href)})}>Tampilkan tautan nota</button>
   {link&&<p><a href={link} target="_blank" rel="noreferrer">Buka nota publik</a> · Tautan berlaku hingga tujuh hari sejak dibuat.<input readOnly aria-label="Tautan nota" value={link} onFocus={e=>e.currentTarget.select()}/></p>}
   <button disabled={busy} onClick={async()=>{if(await confirmAction('Cabut tautan nota '+id+'?', 'Siapa pun yang memiliki tautan lama tidak dapat lagi membuka nota melaluinya.', 'Ya, cabut'))void run(async()=>{await api(path+'/receipt-link','DELETE');setLink('');setMessage('Tautan nota sebelumnya sudah dicabut.')})}}>Cabut tautan nota</button>
   {message&&<p role="status">{message}</p>}
 </details>
}
