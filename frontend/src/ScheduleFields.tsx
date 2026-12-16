import {confirmAction} from './confirmAction';
import {useEffect,useState} from 'react';
import {wibInput} from './DeliveryInfo';
import {api,errorText,type DeliveryOption} from './api';

// Buat pilihan jam dari rentang angka agar format setiap opsi seragam.
const hours=Array.from({length:25},(_,i)=>i);
const time=(hour:number)=>String(hour).padStart(2,'0')+':00';

export function HoursRange({start=8,end=18,onChange}:{start?:number;end?:number;onChange?:(value:string)=>void}){
  const [open,setOpen]=useState(start),[close,setClose]=useState(end);
  function update(a:number,b:number){setOpen(a);setClose(b);onChange?.(time(a)+'–'+time(b)+' WIB')}
  return <><label>Jam mulai (WIB)<select name="start" value={open} onChange={e=>{const h=Number(e.target.value);update(h,Math.max(close,h+1))}}>{hours.slice(0,24).map(h=><option key={h} value={h}>{time(h)}</option>)}</select></label>
    <label>Jam tutup (WIB)<select name="end" value={close} onChange={e=>update(open,Number(e.target.value))}>{hours.slice(open+1).map(h=><option key={h} value={h}>{time(h)}</option>)}</select></label></>;
}
export function OpeningHours(){
 const [value,setValue]=useState('08:00–18:00 WIB');
 return <div className="opening-hours"><HoursRange onChange={setValue}/><input type="hidden" name="hours" value={value}/></div>;
}
export function Holidays({initial=''}:{initial?:string}){
 // Tanggal libur menjadi pengecualian terhadap jam operasional mingguan.
 const [dates,setDates]=useState(()=>initial.split(',').map(d=>d.trim()).filter(Boolean).sort());
 return <div><label>Tanggal libur<input type="date" value="" onChange={e=>{const day=e.target.value;if(day)setDates([...new Set([...dates,day])].sort())}}/></label>
 <small>Pilih tanggal untuk menutup penjemputan dan pengantaran sepanjang hari.</small>
 {dates.length?<ul>{dates.map(d=><li key={d}>{new Date(d+'T12:00:00+07:00').toLocaleDateString('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'})} <button type="button" aria-label={'Hapus tanggal libur '+d} onClick={async()=>{if(await confirmAction('Hapus tanggal libur?',new Date(d+'T12:00:00+07:00').toLocaleDateString('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'})+' tidak lagi ditandai libur setelah pengaturan disimpan.'))setDates(list=>list.filter(v=>v!==d))}}>Hapus</button></li>)}</ul>:<p>Belum ada tanggal libur.</p>}
 <input type="hidden" name="holidays" value={dates.join(',')}/></div>;
}
type Availability={closed:boolean;slots:{time:string;remaining:number}[]};
type VisitProps={label:string;shopId:string;orderId?:string;initial?:string;config?:DeliveryOption|null;onChange?:(v:string)=>void};

export function VisitTime({label,shopId,orderId,initial='',config,onChange}:VisitProps){
 const [date,setDate]=useState(initial.slice(0,10)),[hour,setHour]=useState(initial.slice(11));
 const [result,setResult]=useState<{path:string;data?:Availability;error?:string}>();
 const [retry,setRetry]=useState(0);
 const path='/api/shops/'+encodeURIComponent(shopId)+'/slots?date='+encodeURIComponent(date)+(orderId?'&order='+encodeURIComponent(orderId):'');
 useEffect(()=>{
   if(!date)return;
   let active=true;
   setResult(undefined);
   api<Availability>(path).then(data=>{if(active)setResult({path,data})})
     .catch(e=>{if(active)setResult({path,error:errorText(e)})});
   return ()=>{active=false};
 },[path,date,retry,config?.start,config?.end,config?.capacity,config?.holidays]);
 const current=result?.path===path?result:undefined;
 const slots=current?.data?.slots??[];
 const selected=slots.some(s=>s.time===hour&&s.remaining>0)?hour:'';
 const prompt=!date?'Pilih tanggal dahulu':!current?'Memeriksa jadwal…':current.error?'Jadwal belum tersedia':
   current.data?.closed?'Toko libur':!slots.length?'Tidak ada jam tersedia':!slots.some(s=>s.remaining)?'Semua slot penuh':'Pilih jam';
 return <div>
   <label>{label}<input type="date" required value={date} min={wibInput().slice(0,10)} onChange={e=>{setDate(e.target.value);setHour('');onChange?.('')}}/></label>
   <label>Jam kunjungan (WIB)<select required value={selected} onChange={e=>{
     const next=e.target.value;setHour(next);onChange?.(next?date+'T'+next:'');
   }}>
     <option value="">{prompt}</option>
     {slots.map(s=><option key={s.time} value={s.time} disabled={!s.remaining}>{s.time} · {s.remaining?'Sisa '+s.remaining+' slot':'Penuh'}</option>)}
   </select></label>
   {date&&<small role="status">{current?.error||(!selected&&hour&&current?.data?'Jadwal sebelumnya tidak tersedia. Pilih waktu lain.':!selected?prompt:'')}
     {current&&<button type="button" onClick={()=>setRetry(n=>n+1)}>Perbarui slot</button>}
   </small>}
   <input type="hidden" name="time" value={selected?date+'T'+selected:''}/>
 </div>;
}
