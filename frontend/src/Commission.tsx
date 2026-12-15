import {useEffect, useState} from 'react';
import {api, errorText, rupiah} from './api';

type Version = {
  id: string;
  percentage: number;
  previous: number | null;
  username: string | null;
  created_at: string;
  effective_at: string;
};
const endpoint = '/api/commission-settings';
const date = (s: string) => new Date(s).toLocaleString('id-ID', {timeZone:'Asia/Jakarta'});
const percent = (n: number) => n.toLocaleString('id-ID') + '%';

export function CommissionSettings() {
  const [history,setHistory] = useState<Version[]>([]);
  const [input,setInput] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const current = history[0];
  const rate = Number(input.replace(',','.'));
  const valid = /^\d{1,3}([.,]\d{1,2})?$/.test(input) && rate <= 100;
  const fee = Math.round(rate * 100) * 10;

  useEffect(() => {
    let active = true;
    api<Version[]>(endpoint).then(rows => {
      if (active) {
        setHistory(rows);
        setInput(String(rows[0].percentage).replace('.',','));
      }
    }).catch(e => { if (active) setMessage(errorText(e)); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (!valid || busy || !confirm('Terapkan komisi '+percent(rate)+' untuk pesanan baru?')) return;
    setBusy(true);
    try {
      const rows = await api<Version[]>(endpoint,'POST',{percentage:rate,version:current.id});
      setHistory(rows);
      setMessage('Tarif baru sudah berlaku.');
    } catch(e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return <section className="staff-column">
    <h2>Pengaturan Komisi</h2>
    {message && <p role="status">{message}</p>}
    {current && <>
      <form className="staff-card staff-form" onSubmit={e => {e.preventDefault(); void save();}}>
        <h3>Komisi aktif {percent(current.percentage)}</h3>
        <p>Tarif baru berlaku untuk pesanan yang dibuat setelah perubahan disimpan. Tagihan pelanggan tetap sama.</p>
        <label>Komisi baru (%)<input inputMode="decimal" value={input} disabled={busy}
          onChange={e=>{setMessage('');setInput(e.target.value);}}/></label>
        {valid ? <p>Dari transaksi Rp100.000, platform menerima <strong>{rupiah(fee)}</strong> dan mitra menerima <strong>{rupiah(100000-fee)}</strong>.</p>
          : <p role="alert">Masukkan 0–100 dengan maksimal dua angka desimal.</p>}
        <button className="staff-primary" disabled={!valid || busy || rate===current.percentage}>Simpan perubahan</button>
      </form>
      <h3>Riwayat komisi (WIB)</h3>
      <div className="sales-scroll"><table className="sales-table">
        <thead><tr>{['Diubah pada','Sebelumnya','Tarif baru','Oleh','Mulai berlaku'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{history.map(v=><tr key={v.id}><td>{date(v.created_at)}</td>
          <td>{v.previous===null?'—':percent(v.previous)}</td><td>{percent(v.percentage)}</td>
          <td>{v.username ?? 'Sistem'}</td><td>{date(v.effective_at)}</td></tr>)}</tbody>
      </table></div>
    </>}
  </section>;
}

export type Finance = {
  commission:number; partner:number; paid:number; available:number;
  outstanding:number; recovery:number;
};

export function FinanceTotals({rows}:{rows:Finance[]}) {
  const fields: [keyof Finance,string][] = [
    ['commission','Komisi platform'],['partner','Pendapatan bersih mitra'],
    ['paid','Sudah dicairkan'],['outstanding','Belum dicairkan'],
    ['available','Siap dicairkan'],['recovery','Perlu ditagih kembali']
  ];
  return <div className="sales-totals finance-totals">{fields.map(([key,label])=>
    <div key={key}>{label}<strong>{rupiah(rows.reduce((sum,row)=>sum+row[key],0))}</strong></div>)}</div>;
}
