import {SupportPanel,type SupportOrder} from './SupportPanel';
import {confirmAction} from './confirmAction';
import {useState} from 'react';
import {api,errorText} from './api';

import './timeline.css';

const dayFormat=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'full'});
const clockFormat=new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',timeStyle:'short'});
const phases=[
  {label:'Pemesanan',states:['Menunggu jadwal','Menunggu pembayaran','Menunggu konfirmasi']},
  {label:'Penerimaan',states:['Siap dijemput','Dalam penjemputan','Diterima']},
  {label:'Produksi',states:['Diproses']},
  {label:'Serah terima',states:['Siap diantar','Terjadwal diantar','Dalam pengantaran','Siap diambil','Sudah diserahkan']},
  {label:'Selesai',states:['Selesai']}
];
const names:Record<string,string>={
  'Menunggu jadwal':'Menunggu konfirmasi jadwal jemput','Menunggu konfirmasi':'Menunggu konfirmasi toko',
  'Siap dijemput':'Menunggu kurir penjemputan','Dalam penjemputan':'Kurir sedang menjemput',
  'Diterima':'Pesanan diterima toko','Diproses':'Cucian sedang diproses','Siap diantar':'Cucian siap diantar',
  'Terjadwal diantar':'Pengantaran sudah dijadwalkan','Dalam pengantaran':'Kurir sedang mengantar',
  'Siap diambil':'Cucian siap diambil','Sudah diserahkan':'Cucian sudah diserahkan',
  'Selesai':'Pesanan selesai','Ditolak':'Pesanan ditolak','Dibatalkan':'Pesanan dibatalkan',
  'Lunas':'Pembayaran lunas','Kedaluwarsa':'Tagihan kedaluwarsa','Menunggu verifikasi':'Menunggu verifikasi pembayaran',
  'Menunggu transfer':'Menunggu transfer pelanggan','Selisih diselesaikan':'Selisih pembayaran diselesaikan',
  'Pencairan dicatat':'Pencairan dana mitra dicatat'
};
function readable(text:string){
  // Jangan ubah catatan bebas, termasuk pesan yang berisi pemisah titik tengah.
  if(text.startsWith('Refund simulasi · '))return text.replace('Refund simulasi','Pengembalian dana');
  if(text==='Pembayaran simulasi terverifikasi')return 'Pembayaran terverifikasi';
  if(text==='Pembayaran simulasi tercatat lunas')return 'Pembayaran tercatat lunas';
  if(text.startsWith('Pesanan demo dibuat · '))return text.replace('Pesanan demo dibuat','Pesanan dibuat');
  const parts=text.split(' · ');
  if(parts[0]!=='Pesanan dibuat'&&!Object.hasOwn(names,parts[0]))return text;
  return parts.map(part=>Object.hasOwn(names,part)?names[part]:part).join(' · ');
}

function Progress({status}:{status:string}){
  const current=phases.findIndex(phase=>phase.states.includes(status));
  return <div className="order-phases">
    <p>Status pesanan · <strong>{readable(status)}</strong></p>
    {current>=0&&<ol aria-label="Tahap pesanan">{phases.map((phase,i)=>
      <li key={phase.label} aria-current={current===i?'step':undefined} className={i<current?'past':''}>
        {i<current?'✓ ':''}{phase.label}
      </li>)}</ol>}
  </div>;
}

function Timeline({entries}:{entries:Entry[]}){
  const days=new Map<string,Entry[]>();
  for(const event of entries){
    const day=dayFormat.format(new Date(event.at));
    if(!days.has(day))days.set(day,[]);
    days.get(day)!.push(event);
  }
  return <div className="order-timeline">
    <strong>Riwayat pesanan · Terbaru dahulu</strong>
    {!entries.length&&<p>Belum ada aktivitas yang tercatat.</p>}
    {[...days].map(([date,events])=><div key={date}>
      <h4>{date}</h4>
      <ol>{events.map((event,i)=><li key={i}>
        <small><time dateTime={event.at}>{clockFormat.format(new Date(event.at))} WIB</time> · {event.actor==='Midtrans Sandbox'?'Midtrans':event.actor==='Simulasi demo'?'Sistem':event.actor}</small>
        <div>{readable(event.description)}</div>
      </li>)}</ol>
    </div>)}
  </div>;
}

type Entry={at:string;actor:string;description:string};
// Detail tambahan pada nota memuat riwayat, bantuan, dan pengelolaan tautan untuk pesanan yang dipilih.
export function OrderDetails({id,revision,staff=false,admin=false,canRefund=admin}:{id:string;revision:string;staff?:boolean;admin?:boolean;canRefund?:boolean}){
 const path='/api/orders/'+encodeURIComponent(id);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [link,setLink]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [support,setSupport]=useState<SupportOrder>();
 async function refresh(){
   // Perubahan riwayat dan informasi pesanan memicu pembaruan tampilan tanpa memuat ulang seluruh situs.
   const [history,order]=await Promise.all([api<Entry[]>(path+'/history'),api<SupportOrder>(path)]);
   setEntries(history);setSupport(order);
 }
 async function run(operation:()=>Promise<void>){
   setBusy(true);setMessage('');
   try{await operation()}catch(e){setMessage(errorText(e))}finally{setBusy(false)}
 }
 return <details className={staff?'staff-order-history':undefined} onToggle={e=>{if(e.currentTarget.open)void run(refresh)}}>
   <summary>{staff?'Riwayat dan nota':'Riwayat, bantuan dan tautan nota'}</summary>
   <div className="order-history-content">
   <Progress status={revision}/>
   {support&&<SupportPanel key={JSON.stringify([id,support.support?.number,support.support?.messages?.length])}
     order={support} busy={busy} staff={staff} admin={admin} canRefund={canRefund}
     refresh={()=>void run(refresh)} submit={body=>void run(async()=>{
       const saved=await api<SupportOrder>(path+'/support','POST',body);
       setSupport(saved);
       await refresh();
       setMessage('Pesan tersimpan.');
     })}/>}
   {message&&<p role="status">{message}</p>}
   {support?<Timeline entries={entries}/>:busy&&<p role="status">Memuat riwayat…</p>}
   <div className="order-history-actions">
   <button disabled={busy} onClick={()=>void run(async()=>{const result=await api<{path:string;origin:string|null}>(path+'/receipt-link','POST',{});setLink(new URL(result.path,result.origin||location.origin).href)})}>Tampilkan tautan nota</button>
   <button disabled={busy} onClick={async()=>{if(await confirmAction('Cabut tautan nota '+id+'?', 'Siapa pun yang memiliki tautan lama tidak dapat lagi membuka nota melaluinya.', 'Ya, cabut'))void run(async()=>{await api(path+'/receipt-link','DELETE');setLink('');setMessage('Tautan nota sebelumnya sudah dicabut.')})}}>Cabut tautan nota</button>
   </div>
   {link&&<p><a href={link} target="_blank" rel="noreferrer">Buka nota publik</a> · Tautan berlaku hingga tujuh hari sejak dibuat.<input readOnly aria-label="Tautan nota" value={link} onFocus={e=>e.currentTarget.select()}/></p>}
   </div>
 </details>
}
