import {useState} from 'react';
import {api,errorText,rupiah} from './api';

type Result={matched:number;differences:{reference:string;statement:number|null;internal:number|null;issue:string}[]};

export function Reconciliation(){
  const [result,setResult]=useState<Result>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <details className="staff-card"><summary>Rekonsiliasi transaksi Sandbox</summary>
    <p>Unggah daftar lengkap transaksi settlement untuk satu tanggal WIB. Gunakan CSV dua kolom dengan header <code>order_id,gross_amount</code> dan nominal rupiah tanpa pemisah ribuan. Tanggal pembanding di JINJA adalah tanggal verifikasi pembayaran.</p>
    <form onChange={()=>{setResult(undefined);setError('')}} onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget),file=data.get('statement');
      setResult(undefined);setError('');
      if(!(file instanceof File)||file.size>500000){setError('Pilih CSV maksimal 500 KB.');return}
      setBusy(true);
      try{setResult(await api<Result>('/api/reports/reconciliation','POST',{day:data.get('day'),statement:await file.text()}))}
      catch(err){setError(errorText(err))}finally{setBusy(false)}
    }}>
      <label>Tanggal settlement WIB<input disabled={busy} name="day" type="date" required/></label>
      <label>Laporan settlement<input disabled={busy} name="statement" type="file" accept=".csv,text/csv" required/></label>
      <button disabled={busy}>{busy?'Memeriksa…':'Bandingkan transaksi'}</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<><p role="status">{result.matched} transaksi cocok · {result.differences.length} perlu diperiksa</p>
      {result.differences.length>0&&<table><thead><tr><th>Referensi</th><th>Laporan</th><th>JINJA</th><th>Hasil</th></tr></thead>
        <tbody>{result.differences.map(row=><tr key={row.reference}><td>{row.reference}</td><td>{row.statement===null?'—':rupiah(row.statement)}</td><td>{row.internal===null?'—':rupiah(row.internal)}</td><td>{row.issue}</td></tr>)}</tbody></table>}</>}
  </details>;
}
