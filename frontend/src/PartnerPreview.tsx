import {useEffect,useRef,useState} from 'react';
import {RevenueLine} from './RevenueLine';
import {api,errorText,rupiah,type Order} from './api';

type Day = {amount:number;day?:string};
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
    Promise.all([api<Day[]>('/api/reports/sales?days=30&basis=paid'),api<Order[]>('/api/orders')])
      .then(([days,orders])=>{
        const entries=orders.filter(o=>o.payment?.status==='Lunas')
          .sort((a,b)=>(b.payment?.verifiedAt||b.createdAt).localeCompare(a.payment?.verifiedAt||a.createdAt))
          .slice(0,3).map(o=>({name:o.items.map(i=>i.name).join(', '),bank:o.payment!.bank,amount:o.payment!.amount}));
        if(active){setSales({days,entries});setError('')}
      }).catch(e=>{if(active)setError(errorText(e))});
    return ()=>{active=false};
  },[shopId,visible]);
  const days=sales?.days||[];
  const dates=days.map((d,i)=>d.day?new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d.day+'T00:00:00Z')):'Hari '+(i+1));
  return <section id="putar" ref={card} className="partner-ledger" aria-label="Grafik penjualan mitra">
    <header><h2>Penjualan mitra</h2><small>{shopId?'Toko saya':'Contoh data'}</small></header>
    {error?<p role="alert">{error}</p>:!sales?<p role="status">Memuat penjualan toko…</p>:<div className="ledger-body">
      <figure><figcaption>Pembayaran lunas · {days.length} hari</figcaption>
        <strong>{rupiah(days.reduce((sum,d)=>sum+d.amount,0))}</strong>
        <RevenueLine values={days.map(d=>d.amount)} labels={dates}/>
      </figure>
      <section className="ledger-entries"><h3>Transaksi terakhir</h3>
        {sales.entries.map((entry,index)=><div key={index}><span>{entry.name}<small>{entry.bank}</small></span><b>{rupiah(entry.amount)}</b></div>)}
        {!sales.entries.length&&<p>Belum ada pembayaran lunas.</p>}
      </section>
    </div>}
  </section>;
}
