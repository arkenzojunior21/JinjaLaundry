import {useEffect,useState} from 'react';
import {api,errorText} from './api';
import './evidence.css';

type Photo={id:string;ticket:string;actor:string;role:'customer'|'partner'|'admin';createdAt:string;expiresAt:string};
const roles={customer:'Pelanggan',partner:'Mitra',admin:'Admin'};
const date=(at:string)=>new Date(at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';

function read(file:File){
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(new Error('Foto gagal dibaca. Pilih ulang berkas.'));
    reader.readAsDataURL(file);
  });
}

export function Evidence({orderId,ticket,disabled}:{orderId:string;ticket?:string;disabled:boolean}){
  const path='/api/orders/'+encodeURIComponent(orderId)+'/evidence';
  const [rows,setRows]=useState<Photo[]>();
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    setMessage('');
    api<Photo[]>(path).then(data=>{if(active)setRows(data)}).catch(e=>{if(active)setMessage(errorText(e))});
    return ()=>{active=false};
  },[path,revision]);
  async function upload(form:HTMLFormElement){
    const file=new FormData(form).get('photo');
    if(!(file instanceof File)||file.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)){
      setMessage('Pilih foto JPG, PNG, atau WebP hingga 2 MB.');
      return;
    }
    setBusy(true);setMessage('');
    try{
      const data=await api<Photo[]>(path,'POST',{ticket,photo:await read(file)});
      setRows(data);
      form.reset();
      setMessage('Bukti foto tersimpan.');
    }catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  const count=rows?.filter(row=>row.ticket===ticket).length??0;
  return <details className="ticket-evidence">
    <summary>Bukti foto pesanan {rows?'('+rows.length+')':''}</summary>
    <p>Foto dapat dilihat pelanggan, mitra yang menangani pesanan, dan admin bantuan selama 30 hari. Hindari data pribadi dalam foto.</p>
    {rows?.map(row=>{
      const url=path+'/'+encodeURIComponent(row.id);
      return <figure key={row.id}>
        <a href={url} target="_blank" rel="noreferrer"><img loading="lazy" src={url} alt={'Buka foto tiket '+row.ticket+' dari '+row.actor}/></a>
        <figcaption>{row.ticket} · {roles[row.role]} {row.actor}<br/>{date(row.createdAt)}<br/>Berlaku hingga {date(row.expiresAt)}</figcaption>
      </figure>;
    })}
    {rows&&!rows.length&&<p>Belum ada foto yang tersedia.</p>}
    {rows&&ticket&&(count<3?<form onSubmit={e=>{e.preventDefault();void upload(e.currentTarget)}}>
      <label>Foto untuk {ticket} ({count}/3)
        <input type="file" required name="photo" accept="image/png,image/jpeg,image/webp" disabled={busy||disabled}/>
      </label>
      <small>JPG, PNG, atau WebP hingga 2 MB per foto.</small>
      <button disabled={busy||disabled}>Unggah bukti foto</button>
    </form>:<p>Batas tiga foto pada tiket ini tercapai.</p>)}
    <button type="button" disabled={busy||disabled} onClick={()=>{setRows(undefined);reload(n=>n+1)}}>Segarkan foto</button>
    {(message||busy)&&<p role="status">{busy?'Mengunggah foto…':message}</p>}
  </details>;
}
