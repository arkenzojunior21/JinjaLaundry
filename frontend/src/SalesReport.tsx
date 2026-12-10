import {useEffect,useState} from 'react';
import {api,errorText,rupiah} from './api';
import {RevenueLine} from './RevenueLine';
const shortDate = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
const label = (day:string)=>shortDate.format(new Date(day+'T00:00:00Z'));

export function SalesReport({shops}:{shops?:{id:string;name:string}[]}){
 const [basis,setBasis]=useState('order');
 const [period,setPeriod]=useState(7);
 const [from,setFrom]=useState(''),[to,setTo]=useState('');
 const [store,setStore]=useState('');
 const [rows,setRows]=useState<{day:string;amount:number;count:number;net:number}[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   setLoading(true);setError('');
   if(!period&&(!from||!to)){setLoading(false);setError('Pilih tanggal mulai dan akhir.');return}
   api<typeof rows>('/api/reports/sales?'+(period?'days='+period:'from='+from+'&to='+to)+'&shop='+encodeURIComponent(store)+'&basis='+basis)
     .then(result=>{if(active)setRows(result)})
     .catch(err=>{if(active)setError(errorText(err))})
     .finally(()=>{if(active)setLoading(false)});
   return ()=>{active=false};
 },[period,store,basis,from,to]);
 const days=rows.map(row=>row.day);
 const values=rows;
 const total=values.reduce((sum,v)=>sum+v.amount,0);
 const count=values.reduce((sum,v)=>sum+v.count,0);
 return <section className="staff-column">
   <h2>Laporan penjualan</h2>
   <div className="staff-grid"><label className="staff-field">Periode<select value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={7}>7 hari terakhir</option><option value={30}>30 hari terakhir</option><option value={0}>Pilih tanggal</option></select></label>
   {!period&&<><label>Mulai<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Sampai<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>}
   <label className="staff-field">Dasar tanggal<select value={basis} onChange={e=>setBasis(e.target.value)}><option value="order">Pesanan dibuat</option><option value="paid">Pembayaran terverifikasi</option><option value="cash">Tanggal mutasi pelanggan</option></select></label>
   {shops&&<label className="staff-field">Toko mitra<select value={store} onChange={e=>setStore(e.target.value)}><option value="">Semua toko</option>{shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}</div>
   {loading?<p role="status">Memuat laporan…</p>:error?<p role="alert">{error}</p>:<>
   <div className="sales-totals"><div>Pembayaran bruto<strong>{rupiah(total)}</strong></div><div>Pesanan lunas<strong>{count}</strong></div></div>
   <p>Setelah selisih terselesaikan · {rupiah(values.reduce((n,r)=>n+r.net,0))}</p>
   <a download="laporan-penjualan.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(['Tanggal,Pesanan,Bruto,Neto',...values.map(r=>[r.day,r.count,r.amount,r.net].join(','))].join('\r\n'))}>Unduh CSV</a>
   <figure className="staff-card sales-graph"><figcaption>Penjualan harian</figcaption><p>Pembayaran sebelum pengembalian dana, menurut tanggal {basis==='paid'?'verifikasi pembayaran':'pesanan'} (WIB).</p>
     <RevenueLine values={values.map(v=>v.amount)} labels={days.map(label)}/>
     {!count&&<p>Belum ada pesanan lunas dalam periode ini.</p>}
   </figure>
   <details className="staff-details"><summary>Rincian per hari</summary><table className="sales-table"><thead><tr><th>Tanggal</th><th>Pesanan lunas</th><th>Penjualan</th></tr></thead><tbody>{days.map((day,i)=><tr key={day}><td>{label(day)}</td><td>{values[i].count}</td><td>{rupiah(values[i].amount)}</td></tr>)}</tbody></table></details></>}
 </section>
}
