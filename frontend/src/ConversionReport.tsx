import {useEffect,useState} from 'react';
import {api,errorText} from './api';

type Report={days:number;started:number;submitted:number;percent:number|null};

export function ConversionReport(){
 const [days,setDays]=useState(7),[refresh,setRefresh]=useState(0);
 const [data,setData]=useState<Report>(),[error,setError]=useState('');
 useEffect(()=>{
   let active=true;
   setError('');setData(undefined);
   api<Report>('/api/reports/conversions?days='+days)
     .then(result=>{if(active)setData(result)})
     .catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[days,refresh]);
 return <section className="staff-card staff-column">
   <h3>Konversi pemesanan · Semua toko</h3>
   <div className="staff-row">
     <label>Periode konversi <select value={days} onChange={e=>setDays(Number(e.target.value))}>
       <option value={7}>7 hari terakhir</option><option value={30}>30 hari terakhir</option>
     </select></label>
     <button type="button" onClick={()=>setRefresh(n=>n+1)}>Perbarui konversi</button>
   </div>
   {error?<p role="alert">{error}</p>:data?<div role="status">
     <strong>{data.percent===null?'Belum ada checkout':data.percent.toLocaleString('id-ID')+'% membuat pesanan'}</strong>
     <p>{data.started} pelanggan memulai checkout · {data.submitted} kemudian membuat pesanan</p>
   </div>:<p>Memuat konversi…</p>}
   <small>Setiap akun pelanggan dihitung sekali sejak masuk ke langkah Identitas dalam periode ini, termasuk hari ini (WIB). Pesanan di toko mana pun setelah langkah itu dihitung, termasuk yang belum dibayar atau kemudian dibatalkan. Data dimulai saat pencatatan diaktifkan.</small>
 </section>;
}
