import {BagCheck} from './BagCheck';
import {useState,useEffect} from 'react';
import {api,errorText} from './api';
import './couriers.css';

type Driver={id:string;name:string;username:string};
type Task={id:string;status:string;action:string;address:string;contact:string;phone:string;time:string;pin?:{lat:number;lng:number};arrivedAt?:string;bags?:number};
const labels:Record<string,string>={'pickup-dispatch':'Berangkat menjemput','pickup-received':'Cucian tiba di toko','return-dispatch':'Berangkat mengantar',handover:'Serahkan cucian'};

export function DriverList({order}:{order?:string}){
 const [people,set]=useState<Driver[]>([]),[message,notify]=useState(''),[busy,wait]=useState(false);
 async function load(){set(await api<Driver[]>('/api/couriers'))}
 useEffect(()=>{if(!order)load().catch(e=>notify(errorText(e)))},[order]);
 async function send(url:string,method:string,data:object){
   wait(true);notify('');
   try{
     await api('/api/couriers'+url,method,data);
     await load();notify(order?'Tugas diberikan.':'Daftar kurir diperbarui.');
     return true;
   }catch(e){notify(errorText(e));return false}finally{wait(false)}
 }
 return <details className="jl-driver" open={!order} onToggle={e=>{if(order&&e.currentTarget.open)load().catch(e=>notify(errorText(e)))}}>
   <summary>{order?'Tugaskan ke akun kurir':'Kelola akses kurir'}</summary>
   {people.map(p=><div key={p.id}><strong>{p.name}</strong> · {p.username} {order?
   <button disabled={busy} onClick={()=>send('/'+order,'POST',{courierId:p.id})}>Tugaskan {p.name}</button>:
   <button disabled={busy} onClick={()=>{if(confirm('Nonaktifkan akses dan tugaskan ulang kunjungan yang tersisa?'))void send('/'+p.id,'DELETE',{})}}>Nonaktifkan</button>}</div>)}
   {order&&!people.length&&<p>Buat akun kurir di menu Kurir toko.</p>}
   {!order&&<form onSubmit={async e=>{
     e.preventDefault();const form=e.currentTarget;
     if(await send('','POST',Object.fromEntries(new FormData(form))))form.reset()
   }}>
     <label>Nama kurir<input required name="name" maxLength={80}/></label>
     <label>Nama pengguna<input name="username" required minLength={3} maxLength={40} autoComplete="off"/></label>
     <label>Kata sandi awal<input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required/></label>
     <button disabled={busy}>Buat akun kurir</button>
   </form>}
   <p role="status">{message}</p>
 </details>;
}

export function CourierDesk({name}:{name:string}){
 const [tasks,set]=useState<Task[]>(),[error,notify]=useState(''),[busy,wait]=useState(false);
 async function load(){set(await api<Task[]>('/api/couriers'));notify('')}
 useEffect(()=>{load().catch(e=>notify(errorText(e)))},[]);
 async function act(t:Task,action:string,data:object={}){
   wait(true);
   try{await api('/api/couriers/'+t.id,'POST',{action,...data});await load()}
   catch(e){notify(errorText(e))}finally{wait(false)}
 }
 return <main className="jl-driver courier-desk">
  <button onClick={async()=>{try{await api('/api/logout','POST',{});location.replace('/');location.reload()}catch(e){notify(errorText(e))}}}>Keluar</button>
  <h1>Kunjungan {name}</h1>
  <button disabled={busy} onClick={()=>load().catch(e=>notify(errorText(e)))}>Perbarui daftar</button>
  {error&&<p role="alert">{error}</p>}
  {!tasks&&!error&&<p>Memuat tugas…</p>}{tasks?.length===0&&<p>Belum ada kunjungan aktif.</p>}
  {tasks?.map(t=>{
    const destination=t.pin?t.pin.lat+','+t.pin.lng:t.address;
    const travelling=t.status.startsWith('Dalam');
    return <article className="panel" key={t.id}>
     <small>{t.id}</small><h2>{t.status}</h2>
     <strong>{new Date(t.time).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</strong>
     <p>{t.contact} · <a href={'tel:'+t.phone}>{t.phone}</a></p>
     <a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination)} target="_blank" rel="noreferrer">{t.address} ↗</a>
     {travelling&&<button disabled={busy} onClick={()=>{
       if(!navigator.geolocation){notify('Lokasi tidak tersedia di perangkat ini.');return}
       if(!confirm('Bagikan satu titik lokasi dengan pelanggan dan toko selama maksimal 15 menit?'))return;
       navigator.geolocation.getCurrentPosition(p=>act(t,'location',{lat:p.coords.latitude,lng:p.coords.longitude}),
         ()=>notify('Lokasi tidak dibagikan. Periksa izin perangkat.'),{timeout:10000});
     }}>Bagikan lokasi sekali</button>}
     {travelling&&<button disabled={busy||!!t.arrivedAt} onClick={()=>act(t,'arrive')}>{t.arrivedAt?'Kedatangan tercatat':'Saya tiba di alamat'}</button>}
     {t.action==='handover'&&t.bags&&<BagCheck id={t.id} count={t.bags}/>}
     <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(t,t.action,{proof:f.get('proof'),bags:Number(f.get('bags'))})}}>
       {travelling&&<label>Nama pemberi atau penerima cucian<input required name="proof" maxLength={80}/></label>}
       {t.action==='handover'&&t.bags&&<label>Jumlah kantong diserahkan<input type="number" name="bags" required min={1}/></label>}
       <button disabled={busy||(travelling&&!t.arrivedAt)}>{labels[t.action]}</button>
     </form>
     {travelling&&<details><summary>Kunjungan gagal</summary><form onSubmit={e=>{e.preventDefault();void act(t,'delivery-failed',{note:new FormData(e.currentTarget).get('note')})}}>
       <label>Alasan<input required name="note" maxLength={300}/></label><button disabled={busy}>Laporkan</button>
     </form></details>}
    </article>
  })}
 </main>
}
