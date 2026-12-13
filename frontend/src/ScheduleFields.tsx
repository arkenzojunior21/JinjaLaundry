import {confirmAction} from './confirmAction';
import {useState} from 'react';
import {wibInput} from './DeliveryInfo';
import type {DeliveryOption} from './api';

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
export function VisitTime({label,initial='',config,onChange}:{label:string;initial?:string;config?:DeliveryOption|null;onChange?:(v:string)=>void}){
 const [date,setDate]=useState(initial.slice(0,10)),[hour,setHour]=useState(initial.slice(11));
 const now=wibInput();
 const closed=config?.holidays?.split(',').some(d=>d.trim()===date);
 const slots=hours.slice(config?.start??0,config?.end??24).map(time).filter(h=>date+'T'+h>now);
 const selected=slots.includes(hour)&&!closed?hour:'';
 return <div><label>{label}<input type="date" required value={date} min={now.slice(0,10)} onChange={e=>{setDate(e.target.value);setHour('');onChange?.('')}}/></label>
 <label>Jam kunjungan (WIB)<select required value={selected} onChange={e=>{setHour(e.target.value);onChange?.(date+'T'+e.target.value)}}><option value="">{!date?'Pilih tanggal dahulu':closed?'Toko libur':!slots.length?'Tidak ada jam tersedia':'Pilih jam'}</option>{date&&!closed&&slots.map(h=><option key={h}>{h}</option>)}</select></label>
 <input type="hidden" name="time" value={selected?date+'T'+selected:''}/></div>;
}
