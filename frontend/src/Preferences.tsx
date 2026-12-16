import {useEffect,useState} from 'react';
import {api,errorText} from './api';
import {confirmAction} from './confirmAction';

type Session={public_id:string;created_at:string;current:boolean;expires?:number};
const time=(value:string|number)=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';

export function Sessions(){
  const [rows,setRows]=useState<Session[]>([]);
  const [busy,setBusy]=useState(true),[message,setMessage]=useState('');
  async function refresh(){
    setBusy(true);setMessage('');
    try{setRows(await api<Session[]>('/api/sessions'))}
    catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  useEffect(()=>{void refresh()},[]);
  async function revoke(session:Session){
    const title=session.current?'Keluar dari sesi ini?':'Cabut akses sesi lain?';
    if(!await confirmAction(title,'Sesi yang dimulai pada '+time(session.created_at)+' akan berakhir. Untuk menggunakan akun lagi, pemilik sesi perlu masuk ulang.','Ya, akhiri sesi'))return;
    setBusy(true);setMessage('');
    try{
      await api('/api/sessions/'+encodeURIComponent(session.public_id),'DELETE');
      if(session.current){window.dispatchEvent(new Event('jinja-session-expired'));return}
      setRows(rows=>rows.filter(row=>row.public_id!==session.public_id));
      setMessage('Akses sesi telah dicabut.');
    }catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  return <details>
    <summary>Sesi aktif ({rows.length})</summary>
    {rows.map(row=><article className="profile-address" key={row.public_id}>
      <strong>{row.current?'Sesi ini':'Sesi lain'} · {row.public_id.slice(0,8)}</strong>
      <p>Masuk pada {time(row.created_at)}</p>
      {row.expires&&<p>Berakhir pada {time(row.expires)}</p>}
      <button type="button" disabled={busy} onClick={()=>void revoke(row)}>{row.current?'Keluar dari sesi ini':'Cabut akses sesi'}</button>
    </article>)}
    <button type="button" disabled={busy} onClick={()=>void refresh()}>Segarkan sesi</button>
    {(busy||message)&&<p role="status">{busy?'Memperbarui sesi…':message}</p>}
  </details>;
}

const categories={orders:'Status pesanan, pembayaran, dan pengiriman',production:'Tahap produksi cucian',support:'Laporan dan balasan bantuan'};
type Preferences=Record<keyof typeof categories,boolean>;

export function NotificationPreferences(){
  const [choices,setChoices]=useState<Preferences>();
  const [busy,setBusy]=useState(true),[message,setMessage]=useState('');
  async function load(){
    setBusy(true);setMessage('');
    try{setChoices(await api<Preferences>('/api/preferences'))}
    catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[]);
  async function save(){
    setBusy(true);setMessage('');
    try{
      setChoices(await api<Preferences>('/api/preferences','PUT',choices));
      window.dispatchEvent(new Event('jinja-order-updated'));
      setMessage('Pilihan notifikasi tersimpan.');
    }catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  return <section id="akun-notifikasi" tabIndex={-1}>
    <h2>Preferensi notifikasi</h2>
    <p>Pilih pembaruan untuk lonceng akun dan semua perangkat yang sudah diaktifkan. Riwayat lengkap tetap ada di nota.</p>
    {choices?<form onSubmit={e=>{e.preventDefault();void save()}}>
      {(Object.keys(categories) as (keyof Preferences)[]).map(key=><label key={key} className="profile-check">
        <input type="checkbox" disabled={busy} checked={choices[key]} onChange={e=>{
          setMessage('');setChoices({...choices,[key]:e.target.checked});
        }}/>{categories[key]}
      </label>)}
      <button disabled={busy}>Simpan pilihan notifikasi</button>
    </form>:!busy&&<button type="button" onClick={()=>void load()}>Coba lagi</button>}
    {(busy||message)&&<p role="status">{busy?'Memperbarui pilihan…':message}</p>}
  </section>;
}
