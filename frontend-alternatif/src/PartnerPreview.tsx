import {useEffect,useRef,useState} from 'react';
import {Check,TrendingUp} from 'lucide-react';
import {api,errorText,rupiah,type Order} from './api';

type Day = {amount:number};
type Entry = {name:string;bank:string;amount:number};
type Snapshot = {days:Day[];entries:Entry[]};
const sample:Snapshot = {
  days:[45,68,54,82,74,110,98,121,142,132,166,180,159,204].map(n=>({amount:n*1000})),
  entries:[
    {name:'Cuci lipat',bank:'QRIS',amount:15000},
    {name:'Cuci setrika',bank:'BNI',amount:27000},
    {name:'Selimut',bank:'Mandiri',amount:18000}
  ]
};

export function PartnerPreview({shopId}:{shopId?:string}){
  const [sales,setSales]=useState<Snapshot|null>(shopId?null:sample);
  const [error,setError]=useState('');
  const [visible,setVisible]=useState(false);
  const card=useRef<HTMLElement>(null);
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
    if(card.current)observer.observe(card.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if(!shopId || !visible)return;
    let active=true;
    Promise.all([api<Day[]>('/api/reports/sales?days=30'),api<Order[]>('/api/orders')])
      .then(([days,orders])=>{
        const entries=orders.filter(o=>o.payment?.status==='Lunas')
          .sort((a,b)=>(b.payment?.verifiedAt||b.createdAt).localeCompare(a.payment?.verifiedAt||a.createdAt))
          .slice(0,3).map(o=>({name:o.items.map(i=>i.name).join(', '),bank:o.payment!.bank,amount:o.payment!.amount}));
        if(active){setSales({days,entries});setError('')}
      }).catch(e=>{if(active)setError(errorText(e))});
    return ()=>{active=false};
  },[shopId,visible]);
  const days=sales?.days||[];
  const peak=Math.max(1,...days.map(d=>d.amount));
  const points=days.map((d,i)=>[4+i*392/Math.max(1,days.length-1),93-d.amount*83/peak]);
  const line=points.map(p=>p.join(',')).join(' ');
  const end=points.at(-1);
  const latest=sales?.entries[0];
  return <article ref={card} className="partner-preview" data-visible={visible} aria-label="Grafik penjualan mitra">
    <header><span><TrendingUp size={17}/> Penjualan mitra</span><small>{shopId?'Toko saya':'Contoh data'}</small></header>
    {error?<p role="alert">{error}</p>:!sales?<p role="status">Memuat penjualan toko…</p>:<>
      <div className="preview-amount"><small>Pembayaran lunas · {shopId?'30':'14'} hari</small><strong>{rupiah(days.reduce((sum,d)=>sum+d.amount,0))}</strong></div>
      <svg viewBox="0 0 400 100" className="preview-chart" role="img" aria-label="Grafik nilai pembayaran lunas per hari">
        {[25,60,95].map(y=><path key={y} d={'M4 '+y+'H396'} stroke="#d9e8e3" strokeDasharray="3 5"/>)}
        {end&&<><polygon points={'4,99 '+line+' 396,99'} fill="#ccece4"/><polyline pathLength="1" points={line} fill="none" stroke="#247563" strokeWidth="3" strokeLinejoin="round"/><circle cx={end[0]} cy={end[1]} r="3.5" fill="#247563"/></>}
      </svg>
      <strong className="preview-list-title">Transaksi terakhir</strong>
      {sales.entries.map((entry,index)=><div key={index} className="preview-row"><span>{entry.name}</span><small>{entry.bank}</small><b>{rupiah(entry.amount)}</b></div>)}
      {!latest&&<p>Belum ada pembayaran lunas.</p>}
      {latest&&<div aria-hidden="true" className="preview-toast"><Check size={18}/><span>Pembayaran masuk<b>{rupiah(latest.amount)}</b></span></div>}
    </>}
  </article>;
}
