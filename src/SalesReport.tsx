import {useState} from 'react';
import {rupiah} from './api';
import type {Payment} from './Banks';

type Sale = {shopId:string;createdAt:string;payment?:Payment};
const wib = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'});
const shortDate = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
const label = (day:string)=>shortDate.format(new Date(day+'T00:00:00Z'));

export function SalesReport({orders,shops}:{orders:Sale[];shops?:{id:string;name:string}[]}){
 const [period,setPeriod]=useState(7);
 const [store,setStore]=useState('');
 const today=Date.parse(wib.format(Date.now())+'T00:00:00Z');
 const days=Array.from({length:period},(_,i)=>new Date(today-(period-1-i)*86400000).toISOString().slice(0,10));
 const buckets=new Map(days.map(day=>[day,{amount:0,count:0}]));
 for(const order of orders){
   if((store&&order.shopId!==store)||order.payment?.status!=='Lunas')continue;
   const bucket=buckets.get(wib.format(new Date(order.createdAt)));
   if(bucket){bucket.amount+=order.payment.amount;bucket.count++}
 }
 const values=[...buckets.values()];
 const total=values.reduce((sum,v)=>sum+v.amount,0);
 const count=values.reduce((sum,v)=>sum+v.count,0);
 const peak=Math.max(1,...values.map(v=>v.amount));
 const points=values.map((v,i)=>[12+i*576/(period-1),148-128*v.amount/peak]);
 return <section className="staff-column">
   <h2>Laporan penjualan</h2>
   <div className="staff-grid"><label className="staff-field">Periode<select value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={7}>7 hari terakhir</option><option value={30}>30 hari terakhir</option></select></label>
   {shops&&<label className="staff-field">Toko mitra<select value={store} onChange={e=>setStore(e.target.value)}><option value="">Semua toko</option>{shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}</div>
   <div className="sales-totals"><div>Total penjualan lunas<strong>{rupiah(total)}</strong></div><div>Pesanan lunas<strong>{count}</strong></div></div>
   <figure className="staff-card sales-graph"><figcaption>Penjualan harian</figcaption><p>Transfer terverifikasi, dikelompokkan menurut tanggal pesanan (WIB).</p>
     <svg viewBox="0 0 600 160" role="img" aria-label={'Grafik penjualan dari '+label(days[0])+' sampai '+label(days[period-1])+', total '+rupiah(total)}>
       {[20,84,148].map(y=><path key={y} d={'M12 '+y+'H588'} stroke="#ceded5" strokeDasharray="4 4"/>)}
       <polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="#276e5c" strokeWidth="3"/>
       {points.map(([x,y],i)=><circle key={days[i]} cx={x} cy={y} r={period===7?4:2.5} fill="#276e5c"><title>{label(days[i])} · {rupiah(values[i].amount)}</title></circle>)}
     </svg><div className="sales-axis"><span>{label(days[0])}</span><span>{label(days[period-1])}</span></div>
     {!count&&<p>Belum ada pesanan lunas dalam periode ini.</p>}
   </figure>
   <details className="staff-details"><summary>Rincian per hari</summary><table className="sales-table"><thead><tr><th>Tanggal</th><th>Pesanan lunas</th><th>Penjualan</th></tr></thead><tbody>{days.map((day,i)=><tr key={day}><td>{label(day)}</td><td>{values[i].count}</td><td>{rupiah(values[i].amount)}</td></tr>)}</tbody></table></details>
 </section>
}
