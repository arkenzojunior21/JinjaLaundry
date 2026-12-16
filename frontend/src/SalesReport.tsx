import {FinanceTotals, type Finance} from './Commission';
import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,rupiah} from './api';
import {RevenueLine} from './RevenueLine';
// Tanggal laporan perlu konsisten dengan tanggal yang tampil pada grafik dan berkas ekspor.
const shortDate = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
const label = (day:string)=>shortDate.format(new Date(day+'T00:00:00Z'));

type SalesDay = Finance & {refunds:number; extra:number;day:string; amount:number; count:number; net:number};
const headers = ['Tanggal', 'Pesanan lunas', 'Bruto', 'Setelah selisih', 'Refund', 'Tambahan', 'Komisi', 'Bersih mitra', 'Dicairkan', 'Belum cair', 'Tersedia', 'Tagih kembali'];
const amounts = (r:SalesDay) => [r.amount,r.net,r.refunds,r.extra,r.commission,r.partner,r.paid,r.outstanding,r.available,r.recovery];
const currencyFormat = '"Rp" #,##0';

function SalesPreview({rows,scope,basis}:{rows:SalesDay[];scope:string;basis:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [mode,setMode]=useState<'print'|'download'>('print');
  function preview(next:'print'|'download'){
    setMode(next);
    setFailed(false);
    dialog.current?.showModal();
  }
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // Ekspor memakai data laporan. Sesuaikan judul kolom dan urutan nilai bersama-sama saat menambah kolom.
  async function download() {
    setSaving(true);
    setFailed(false);
    try {
      const {default: writeExcelFile} = await import('write-excel-file/browser');
      const header = headers.map(value => ({
        value, fontWeight: 'bold' as const, backgroundColor: '#162234', color: '#FFFFFF'
      }));
      const data = rows.map(row => [
        {value: new Date(row.day + 'T00:00:00Z'), format: 'yyyy-mm-dd'},
        {value: row.count},
        ...amounts(row).map(value=>({value,format:currencyFormat}))
      ]);
      await writeExcelFile([header, ...data], {
        sheet: 'Penjualan', stickyRowsCount: 1,
        columns: headers.map(()=>({width:24}))
      }).toFile('laporan-penjualan.xlsx');
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <div className="staff-actions">
    <button type="button" onClick={()=>preview('print')}>Cetak laporan</button>
    <button type="button" onClick={()=>preview('download')}>Unduh Excel (.xlsx)</button>
    {createPortal(<dialog ref={dialog} className="sales-report-dialog" aria-labelledby="sales-preview-title">
    <header><h2 id="sales-preview-title">Laporan penjualan</h2>
      <p>{scope} · {rows[0]?.day} – {rows[rows.length-1]?.day} · {basis} (WIB)</p>
    </header>
    <div className="sales-scroll" tabIndex={0} role="region" aria-label="Rincian penjualan harian">
      <table className="sales-table">
        <thead><tr>{headers.map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.day}>
          <td>{row.day}</td><td>{row.count}</td>{amounts(row).map((value,i)=><td key={headers[i+2]}>{rupiah(value)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <footer className="staff-actions">
      <button type="button" onClick={()=>dialog.current?.close()}>Tutup</button>
      {mode==='print'?<button type="button" onClick={()=>window.print()}>Cetak</button>:
        <button type="button" disabled={saving} onClick={download}>{saving?'Menyiapkan Excel…':'Simpan Excel (.xlsx)'}</button>}
    </footer>
    {failed && <p role="alert">Gagal membuat file Excel. Silakan coba lagi.</p>}
    </dialog>,document.body)}
  </div>;
}

export function SalesReport({shops,shopName}:{shopName?:string;shops?:{id:string;name:string}[]}){
 const [basis,setBasis]=useState('order');
 // Periode yang dipilih mengatur cakupan data yang diminta dari server.
 const [period,setPeriod]=useState(7);
 const [from,setFrom]=useState(''),[to,setTo]=useState('');
 const [store,setStore]=useState('');
 const [rows,setRows]=useState<SalesDay[]>([]);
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
   <p>Refund terselesaikan {rupiah(rows.reduce((n,r)=>n+r.refunds,0))} · Tambahan {rupiah(rows.reduce((n,r)=>n+r.extra,0))}</p>
   <FinanceTotals rows={rows}/>
   <p>Komisi dan saldo menunjukkan kondisi terkini pesanan lunas yang sudah diserahkan. Tambahan yang diterima langsung oleh toko mengurangi saldo pencairan.</p>
   {basis==='cash' && <p>Saldo dan komisi dikelompokkan menurut tanggal verifikasi pembayaran. Refund dan tambahan mengikuti tanggal penyelesaian.</p>}
   <SalesPreview rows={rows} scope={shopName||shops?.find(s=>s.id===store)?.name||"Semua toko"} basis={basis==="order"?"Pesanan dibuat":basis==="paid"?"Pembayaran terverifikasi":"Tanggal mutasi pelanggan"}/>
   <figure className="staff-card sales-graph"><figcaption>Penjualan harian</figcaption><p>Pembayaran sebelum pengembalian dana, menurut tanggal {basis==='paid'?'verifikasi pembayaran':'pesanan'} (WIB).</p>
     <RevenueLine values={values.map(v=>v.amount)} labels={days.map(label)}/>
     {!count&&<p>Belum ada pesanan lunas dalam periode ini.</p>}
   </figure>
   </>}
 </section>
}
