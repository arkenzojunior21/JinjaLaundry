import {useEffect,useState,type FormEvent} from 'react';
import {api,errorText} from './api';
import {confirmAction} from './confirmAction';

const groups=[
  ['stock','Stok bahan'],['machine','Mesin'],['rack','Rak'],['team','Tim']
] as const;
type Kind=typeof groups[number][0];
type Entry={id:string;kind:Kind;revision:number;name:string;quantity?:number;unit?:string;minimum?:number;role?:string;status?:string;assignment?:string};
const states={
  machine:['Tersedia','Dipakai','Perawatan'],
  rack:['Kosong','Terisi'],
  team:['Bertugas','Libur']
};

export function Resources(){
 const [kind,setKind]=useState<Kind>('stock');
 const [entries,setEntries]=useState<Entry[]>([]);
 const [editing,setEditing]=useState<Entry>();
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
   let active=true;
   api<Entry[]>('/api/resources').then(data=>{if(active)setEntries(data)})
     .catch(e=>{if(active)setError(errorText(e))}).finally(()=>{if(active)setBusy(false)});
   return ()=>{active=false};
 },[refresh]);
 const list=entries.filter(entry=>entry.kind===kind);
 const title=groups.find(([value])=>value===kind)![1];
 function reset(){
   setEditing(undefined);setError('');setNotice('');
 }
 async function save(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=event.currentTarget;
   const fields=Object.fromEntries(new FormData(form));
   const amounts=kind==='stock'?{quantity:Number(fields.quantity),minimum:Number(fields.minimum)}:{};
   setBusy(true);setError('');setNotice('');
   try{
     const result=await api<Entry>(editing?'/api/resources/'+editing.id:'/api/resources',editing?'PATCH':'POST',
       {...fields,...amounts,kind,revision:editing?.revision});
     setEntries(rows=>[result,...rows.filter(row=>row.id!==result.id)]);
     form.reset();setEditing(undefined);setNotice(result.name+' disimpan.');
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 async function remove(entry:Entry){
   if(!await confirmAction('Hapus '+entry.name+'?','Data dihapus dari daftar '+title.toLowerCase()+' toko.','Hapus'))return;
   setBusy(true);setError('');setNotice('');
   try{
     await api('/api/resources/'+entry.id,'DELETE',{revision:entry.revision});
     setEntries(rows=>rows.filter(row=>row.id!==entry.id));
     if(editing?.id===entry.id)setEditing(undefined);
     setNotice(entry.name+' dihapus.');
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <section className="staff-column" aria-label="Sumber daya toko">
   <div className="resource-tabs">{groups.map(([key,label])=><button type="button" key={key} disabled={busy}
     aria-pressed={key===kind} onClick={()=>{if(kind!==key){reset();setKind(key)}}}>{label}</button>)}</div>
   <p>{{
     stock:'Pantau sisa bahan dan tentukan kapan deterjen atau pewangi perlu diisi ulang.',
     rack:'Catat lokasi penyimpanan cucian. Saat rak terisi, masukkan nomor pesanan agar cucian mudah ditemukan saat pengambilan.',
     machine:'Perbarui status mesin untuk menghitung kapasitas produksi toko.',
     team:'Catat siapa yang bertugas dan pekerjaan yang ditangani hari ini.'
   }[kind]}</p>
   <form className="staff-form staff-card" key={editing?.id??kind} onSubmit={save}>
     <div className="staff-row"><h3>{editing?'Ubah':'Tambah'} {title.toLowerCase()}</h3>
       <button type="button" disabled={busy} onClick={()=>{reset();setBusy(true);setRefresh(n=>n+1)}}>Muat ulang</button></div>

     {kind==='machine'&&<div>
       <strong>{list.filter(row=>row.status==='Tersedia').length} tersedia · {list.filter(row=>row.status==='Dipakai').length} dipakai · {list.filter(row=>row.status==='Perawatan').length} dalam perawatan</strong>
       <p>Estimasi pelanggan memakai satu mesin per pesanan. Untuk mesin yang dipakai, isi nomor pesanan lengkap agar mesin dihitung kembali setelah target selesai. Mesin dalam perawatan tidak dihitung.</p>
     </div>}
     <div className="staff-grid">
       <label>Nama {kind==='team'?'anggota':kind==='stock'?'bahan':title.toLowerCase()}<input name="name" autoFocus={!!editing} required maxLength={80} defaultValue={editing?.name}/></label>
       {kind==='stock'?<>
         <label>Satuan<input name="unit" required maxLength={20} placeholder="Liter, kg, atau bungkus" defaultValue={editing?.unit}/></label>
         <label>Jumlah saat ini<input name="quantity" type="number" min="0" step="0.001" max="1000000" required defaultValue={editing?.quantity}/></label>
         <label>Batas stok minimum<input name="minimum" type="number" min="0" step="0.001" max="1000000" required defaultValue={editing?.minimum??0}/></label>
       </>:<>
         {kind==='team'&&<label>Peran<input name="role" required maxLength={60} placeholder="Contoh, kurir" defaultValue={editing?.role}/></label>}
         <label>Status<select name="status" defaultValue={editing?.status}>{states[kind].map(value=><option key={value}>{value}</option>)}</select></label>
         <label>{kind==='team'?'Penugasan':'Nomor pesanan atau penggunaan'}<input name="assignment" maxLength={160} defaultValue={editing?.assignment}/></label>
       </>}
     </div>
     <div className="staff-row"><button disabled={busy}>{editing?'Simpan perubahan':'Tambah '+title.toLowerCase()}</button>
       {editing&&<button type="button" disabled={busy} onClick={reset}>Batal</button>}</div>
     {error&&<p role="alert">{error}</p>}
     <div role="status">{busy?'Memproses…':notice}</div>
   </form>
   {!busy&&!error&&!list.length&&<p className="staff-empty">Belum ada data {title.toLowerCase()}.</p>}
   {list.map(entry=><article className="staff-card" key={entry.id}>
     <h3>{entry.name}</h3>
     {entry.kind==='stock'?<p>{entry.quantity} {entry.unit} · Minimum {entry.minimum} {entry.unit}
       {Number(entry.quantity)<=Number(entry.minimum)&&<strong> · Perlu diisi ulang</strong>}</p>:
       <p>{[entry.role,entry.status,entry.assignment].filter(Boolean).join(' · ')}</p>}
     <div className="staff-row">
       <button type="button" disabled={busy} onClick={()=>{reset();setEditing(entry)}}>Ubah</button>
       <button type="button" disabled={busy} onClick={()=>void remove(entry)}>Hapus</button>
     </div>
   </article>)}
 </section>;
}

const productionFields=[
  ['machine','machine','Mesin cuci','Tersedia'],
  ['employee','team','Pegawai','Bertugas'],
  ['rack','rack','Rak','Kosong']
] as const;

export function ProductionResources({orderId}:{orderId:string}){
  const [entries,setEntries]=useState<Entry[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  function load(){
    setLoading(true);
    setError('');
    api<Entry[]>('/api/resources').then(setEntries)
      .catch(e=>setError(errorText(e))).finally(()=>setLoading(false));
  }
  useEffect(load,[]);
  return <fieldset className="staff-grid" style={{border:0,padding:0,minWidth:0}}>
    {productionFields.map(([field,kind,label,status])=>{
      const options=entries.filter(entry=>entry.kind===kind && (entry.status===status ||
        (entry.assignment===orderId && ['Dipakai','Terisi'].includes(entry.status??''))));
      return <label key={field}>{label}
        <select name={field}>
          <option value="">{loading?'Memuat…':options.length?'Tidak digunakan':'Belum tersedia'}</option>
          {options.map(entry=><option key={entry.id} value={entry.name}>{entry.name}{entry.role&&' · '+entry.role}</option>)}
        </select>
      </label>;
    })}
    {error&&<p role="alert">{error}</p>}
    <button type="button" disabled={loading} onClick={load}>Perbarui pilihan</button>
  </fieldset>;
}
