import {useEffect,useState} from 'react';
import {RevenueLine} from './RevenueLine';
import {api,errorText,rupiah} from './api';

type Day = {day:string;amount:number};
// Data contoh membantu menampilkan bentuk grafik saat belum ada data toko yang dipilih.
const sample:Day[] = [90000,120000,105000,150000,130000,210000,175000]
  .map((amount,index)=>({day:'2026-11-'+(23+index),amount}));
const dayLabel=new Intl.DateTimeFormat('id-ID',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});

export function PartnerPreview({shopId}:{shopId?:string}){
  const [days,setDays]=useState<Day[]|null>(shopId?null:sample);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!shopId)return;
    let active=true;
    api<Day[]>('/api/reports/sales?days=7&basis=paid')
      .then(rows=>{if(active)setDays(rows)})
      .catch(e=>{if(active)setError(errorText(e))});
    return ()=>{active=false};
  },[shopId]);
  if(error)return <p role="alert">{error}</p>;
  if(!days)return <p role="status">Memuat laporan toko…</p>;
  // Label hari dan nilai pada grafik harus mengikuti urutan tanggal yang sama.
  const labels=days.map(row=>dayLabel.format(new Date(row.day+'T00:00:00Z')));
  const values=days.map(row=>row.amount);
  const peak=Math.max(0,...values);
  return <figure className="benefit-chart">
    <figcaption><h4>Pembayaran lunas per hari</h4><small>{shopId?'Toko Anda · 7 hari terakhir':'Contoh laporan · 7 hari'}</small></figcaption>
    <div className="benefit-stats"><div><span>Total periode ini</span><strong>{rupiah(values.reduce((sum,n)=>sum+n,0))}</strong></div>
      {peak>0&&<div><span>Hari tertinggi · {labels[values.indexOf(peak)]}</span><strong>{rupiah(peak)}</strong></div>}</div>
    <RevenueLine values={values} labels={labels}/>
    <details><summary>Lihat nominal tiap hari</summary><dl>{days.map((row,i)=><div key={row.day}><dt>{labels[i]}</dt><dd>{rupiah(row.amount)}</dd></div>)}</dl></details>
  </figure>;
}
