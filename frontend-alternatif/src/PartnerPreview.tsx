import {useEffect,useRef,useState} from 'react';
import {ReceiptText,TrendingUp} from 'lucide-react';
import {api,errorText,rupiah,type Order} from './api';

type Day = {amount:number;day?:string};
const dateLabel=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
function axisLabel(day:Day|undefined,index:number){
  return day?.day?dateLabel.format(new Date(day.day+'T00:00:00Z')):'Hari '+index;
}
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
  const [period,setPeriod]=useState<'week'|'all'>('all');
  const days=period==='week'?sales?.days.slice(-7)||[]:sales?.days||[];
  const peak=Math.max(1,...days.map(d=>d.amount));
  const points=days.map((d,i)=>[4+i*392/Math.max(1,days.length-1),93-d.amount*83/peak]);
  const line=points.map(p=>p.join(',')).join(' ');
  const end=points.at(-1);
  return <article ref={card} className="partner-preview" data-visible={visible} aria-label="Grafik penjualan mitra">
    <header><span><TrendingUp size={17}/> Penjualan mitra</span><small>{shopId?'Toko saya':'Contoh data'}</small></header>
    {error?<p role="alert">{error}</p>:!sales?<p role="status">Memuat penjualan toko…</p>:<>
      <div className="preview-amount"><small>Total pembayaran lunas</small><strong>{rupiah(days.reduce((sum,d)=>sum+d.amount,0))}</strong></div>
      <div className="chart-tools"><span>Penjualan harian</span><div aria-label="Periode penjualan" role="group">{(['week','all'] as const).map(value=><button key={value} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{value==='week'?7:shopId?30:14} hari</button>)}</div></div>
      <svg viewBox="0 0 400 100" className="preview-chart" role="img" aria-label="Grafik nilai pembayaran lunas per hari">
        {[25,60,95].map(y=><path key={y} d={'M4 '+y+'H396'} stroke="#d6e2ec" strokeDasharray="3 5"/>)}
        {end&&<><defs><linearGradient id="revenue-fill" x2="0" y2="1"><stop stopColor="#69c3f6" stopOpacity=".48"/><stop offset="1" stopColor="#69c3f6" stopOpacity=".05"/></linearGradient></defs><polygon points={'4,99 '+line+' 396,99'} fill="url(#revenue-fill)"/><polyline pathLength="1" points={line} fill="none" stroke="#1689cc" strokeWidth="3" strokeLinejoin="round"/><circle cx={end[0]} cy={end[1]} r="3.5" fill="#1689cc"/></>}
      </svg>
      <div className="chart-scale"><span>{axisLabel(days[0],1)}</span><span>{axisLabel(days.at(-1),days.length)}</span></div><strong className="preview-list-title">Transaksi terakhir</strong>
      {sales.entries.map((entry,index)=><div key={index} className="preview-row"><span><ReceiptText size={15}/>{entry.name}</span><small>{entry.bank}</small><b>{rupiah(entry.amount)}</b></div>)}
      {!sales.entries.length&&<p>Belum ada pembayaran lunas.</p>}

    </>}
  </article>;
}
