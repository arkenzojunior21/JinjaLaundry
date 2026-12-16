import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {api,errorText,rupiah} from './api';

type Report={
  at:string;production:number;overdue:number;missing:number;tickets:number;late:number;escalated:number;
  refunds:number;amount:number;pending:number;expired:number;orders:number;paid:number;completed:number;
  customers:number;repeat:number;measured:number;punctual:number;services:{name:string;orders:number}[];
};
type Props={shopName?:string;shops?:{id:string;name:string}[]};

const styles=`
.ops-metrics {overflow-wrap:anywhere;min-width:0}
.ops-metrics .ops-controls {display:flex;gap:.8rem;align-items:end;flex-wrap:wrap;margin:1rem 0}
.ops-metrics .ops-controls label {display:grid;gap:.35rem;min-width:0}
.ops-metrics .ops-controls select {background:white;color:inherit;font:inherit;border:1px solid #a7bacb;border-radius:5px;padding:.55rem;min-width:0;max-width:100%}
.ops-summary-meta {margin:0 0 1rem;display:flex;align-items:baseline;gap:.25rem .75rem;flex-wrap:wrap}
.ops-metrics .ops-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));gap:1rem}
.ops-metrics .ops-grid section {min-width:0;border:1px solid #cdd8e4;border-radius:10px;break-inside:avoid;padding:.95rem}
.ops-grid dl {margin:0}
.ops-grid dl div,.ops-grid li {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.75rem;align-items:baseline;padding:.45rem 0;line-height:1.45}
.ops-grid :is(dd,li strong) {text-align:right;max-width:10ch;overflow-wrap:anywhere}
.ops-grid dd {margin:0;font-weight:700;font-variant-numeric:tabular-nums}
.ops-grid ol {padding:0;list-style:none;margin:0}
.ops-grid .ops-action {color:#a6321c}
.ops-grid h4 {font-size:1rem;line-height:1.35;margin:0 0 .6rem}
.ops-grid small {display:block;margin-top:.6rem;line-height:1.5}
.ops-metrics .ops-period-title {margin:1.4rem 0 .75rem;line-height:1.35}
.ops-paper {display:none}
@media print {
  body:has(> .ops-paper)>:not(.ops-paper){display:none!important}
  body>.ops-paper {display:block;color:black;font-size:10pt}
  .ops-paper .ops-grid {grid-template-columns:1fr 1fr}
}
`;

function Summary({row:r,days,scope}:{row:Report;days:number;scope:string}){
  return <>
    <p className="ops-summary-meta"><strong>{scope}</strong><time dateTime={r.at}>{new Date(r.at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</time></p>
    <div className="ops-grid">
      <section>
        <h4>Produksi aktif</h4>
        <dl>
          <div><dt>Sedang dikerjakan</dt><dd>{r.production}</dd></div>
          <div><dt>Melewati batas waktu</dt><dd className={r.overdue?'ops-action':''}>{r.overdue}</dd></div>
          <div><dt>Tanpa estimasi selesai</dt><dd className={r.missing?'ops-action':''}>{r.missing}</dd></div>
        </dl>
        <small>Sejak penerimaan kantong sampai cucian siap. Termasuk pesanan lama.</small>
      </section>
      <section>
        <h4>Pengaduan terbuka</h4>
        <dl>
          <div><dt>Total tiket</dt><dd>{r.tickets}</dd></div>
          <div><dt>Melewati target</dt><dd className={r.late?'ops-action':''}>{r.late}</dd></div>
          <div><dt>Diteruskan ke admin</dt><dd>{r.escalated}</dd></div>
        </dl>
      </section>
      <section>
        <h4>Pembayaran dan refund aktif</h4>
        <dl>
          <div><dt>Menunggu transfer atau verifikasi</dt><dd>{r.pending}</dd></div>
          <div><dt>Tagihan kedaluwarsa</dt><dd>{r.expired}</dd></div>
          <div><dt>Refund belum selesai</dt><dd>{r.refunds}</dd></div>
          <div><dt>Nilai refund tertunda</dt><dd>{rupiah(r.amount)}</dd></div>
        </dl>
      </section>
    </div>
    <h3 className="ops-period-title">Pesanan yang dibuat dalam {days} hari terakhir</h3>
    <div className="ops-grid">
      <section>
        <h4>Perkembangan pesanan</h4>
        <dl>
          <div><dt>Pesanan masuk</dt><dd>{r.orders}</dd></div>
          <div><dt>Pembayaran lunas</dt><dd>{r.paid}</dd></div>
          <div><dt>Sudah diserahkan atau selesai</dt><dd>{r.completed}</dd></div>
          <div><dt>Cucian siap tepat waktu</dt><dd>{r.measured?r.punctual+' dari '+r.measured:'—'}</dd></div>
        </dl>
        <small>Ketepatan waktu dihitung jika waktu siap dan batas produksi tercatat.</small>
      </section>
      <section>
        <h4>Pelanggan</h4>
        <dl>
          <div><dt>Pelanggan unik</dt><dd>{r.customers}</dd></div>
          <div><dt>Pesan dua kali atau lebih</dt><dd>{r.repeat}</dd></div>
        </dl>
        <small>Pelanggan dan layanan dihitung dari pesanan yang sudah diserahkan atau selesai.</small>
      </section>
      <section>
        <h4>Layanan terpopuler</h4>
        {r.services.length?<ol>{r.services.map(s=><li key={s.name}><span>{s.name}</span><strong>{s.orders}</strong></li>)}</ol>:<p>Belum ada pesanan yang diserahkan.</p>}
        {!!r.services.length&&<small>Maksimal lima layanan berdasarkan jumlah pesanan.</small>}
      </section>
    </div>
  </>;
}

export function Metrics({shops,shopName}:Props){
  const [shop,setShop]=useState(''),[days,setDays]=useState(7),[revision,reload]=useState(0);
  const [row,setRow]=useState<Report>(),[error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setError('');setRow(undefined);
    const params=new URLSearchParams({shop,days:String(days)});
    api<Report>('/api/reports/metrics?'+params).then(result=>{if(active)setRow(result)})
      .catch(e=>{if(active)setError(errorText(e))});
    return ()=>{active=false};
  },[shop,days,revision]);
  const scope=shops?(shops.find(s=>s.id===shop)?.name??'Semua toko'):shopName??'Toko saya';
  const summary=row&&<Summary row={row} days={days} scope={scope}/>;
  return <section className="ops-metrics">
    <style>{styles}</style>
    <h2>Ringkasan operasional</h2>
    <div className="ops-controls">
      {shops&&<label>Toko<select value={shop} onChange={e=>setShop(e.target.value)}>
        <option value="">Semua toko</option>
        {shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>}
      <label>Periode pesanan<select value={days} onChange={e=>setDays(Number(e.target.value))}>
        <option value="7">7 hari terakhir</option><option value="30">30 hari terakhir</option>
      </select></label>
      <button onClick={()=>reload(n=>n+1)}>Segarkan data</button>
      <button disabled={!row} onClick={()=>window.print()}>Cetak atau simpan PDF</button>
    </div>
    {error?<p role="alert">{error}</p>:summary??<p role="status">Memuat ringkasan…</p>}
    {row&&createPortal(<div className="ops-metrics ops-paper"><h2>JINJA Laundry · Ringkasan operasional</h2>{summary}</div>,document.body)}
  </section>;
}
