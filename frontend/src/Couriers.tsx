import {distanceKm,etaText,type Point} from './courierDistance';
import {BagCheck} from './BagCheck';
import {useState,useEffect} from 'react';
import {api,errorText} from './api';
import './couriers.css';

type Driver={id:string;name:string;phone:string};
type Task={id:string;status:string;action:string;address:string;contact:string;phone:string;time:string;pin?:Point;position?:Point&{at:string;live?:boolean};arrivedAt?:string;bags?:number};
const labels:Record<string,string>={'pickup-dispatch':'Berangkat menjemput','pickup-received':'Cucian tiba di toko','return-dispatch':'Berangkat mengantar',handover:'Serahkan cucian'};

export function CourierFields({initialName='',initialPhone=''}:{initialName?:string;initialPhone?:string}){
 const [contacts,setContacts]=useState<Driver[]>([]);
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhone);
 const [listError,setListError]=useState('');
 useEffect(()=>{
   let active=true;
   api<Driver[]>('/api/couriers').then(rows=>{if(active)setContacts(rows)})
     .catch(e=>{if(active)setListError(errorText(e))});
   return ()=>{active=false};
 },[]);
 return <>
   {contacts.length>0&&<label>Kontak tersimpan<select value="" onChange={e=>{
     const selected=contacts.find(contact=>contact.id===e.target.value);
     if(selected){setName(selected.name);setPhone(selected.phone)}
   }}><option value="">Pilih kontak kurir</option>{contacts.map(contact=><option key={contact.id} value={contact.id}>{contact.name}</option>)}</select></label>}
   {listError&&<small>Kontak tersimpan belum bisa dimuat. Isi nama dan nomor secara manual.</small>}
   <label>Nama kurir<input required maxLength={80} name="courier" value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>Nomor HP kurir<input type="tel" required maxLength={24} name="courierPhone" value={phone} onChange={e=>setPhone(e.target.value)}/></label>
 </>;
}

export function DriverList({order,assign}:{order?:string;assign?:(id:string)=>Promise<boolean>}){
 const [people,set]=useState<Driver[]>([]),[message,notify]=useState(''),[busy,wait]=useState(false);
 async function load(){set(await api<Driver[]>('/api/couriers'))}
 useEffect(()=>{if(!order)load().catch(e=>notify(errorText(e)))},[order]);
 async function send(url:string,method:string,data:object){
   wait(true);notify('');
   try{
     await api('/api/couriers'+url,method,data);
     await load();notify(order?'Kurir ditetapkan.':'Daftar kurir diperbarui.');
     return true;
   }catch(e){notify(errorText(e));return false}finally{wait(false)}
 }
 return <details className="jl-driver" open={!order} onToggle={e=>{if(order&&e.currentTarget.open)load().catch(e=>notify(errorText(e)))}}>
   <summary>{order?'Pilih kurir toko':'Daftar kontak kurir'}</summary>
   {people.map(p=><div key={p.id} className="driver-contact"><span><strong>{p.name}</strong><a href={'tel:'+p.phone}>{p.phone}</a></span> {order?
   <button disabled={busy} onClick={()=>void assign?.(p.id)}>Tugaskan {p.name}</button>:
   <button disabled={busy} onClick={()=>{if(confirm('Hapus kontak kurir ini dari daftar toko?'))void send('/'+p.id,'DELETE',{})}}>Hapus</button>}</div>)}
   {order&&!people.length&&<p>Tambahkan nama dan nomor HP di menu Kurir toko.</p>}
   {!order&&<form onSubmit={async e=>{
     e.preventDefault();const form=e.currentTarget;
     if(await send('','POST',Object.fromEntries(new FormData(form))))form.reset()
   }}>
     <h3>Tambah kontak kurir</h3>
     <label>Nama kurir<input required name="name" maxLength={80}/></label>
     <label>Nomor HP<input name="phone" type="tel" required maxLength={24} autoComplete="tel"/></label>
     <button disabled={busy}>Simpan kontak kurir</button>
   </form>}
   <p role="status">{message}</p>
 </details>;
}

export function CourierDesk({name}:{name:string}){
 const [origin,setOrigin]=useState<Point>();
 const [tracking,track]=useState('');
 const [locationError,locationNotice]=useState('');
 const [tasks,set]=useState<Task[]>(),[error,notify]=useState(''),[busy,wait]=useState(false);
 async function load(){set(await api<Task[]>('/api/couriers'));notify('')}
 useEffect(()=>{load().catch(e=>notify(errorText(e)))},[]);
 // Hanya satu kunjungan yang menerima pembaruan. Hentikan saat tab disembunyikan.
 useEffect(()=>{
   if(!tracking)return;
   let active=true,sending=false;
   let pending:Promise<unknown>|undefined;
   const path='/api/couriers/'+encodeURIComponent(tracking);
   function stop(){track('')}
   function update(){
     if(sending||!active)return;
     if(document.hidden){stop();return}
     sending=true;
     navigator.geolocation.getCurrentPosition(async p=>{
       if(!active)return;
       const point={lat:p.coords.latitude,lng:p.coords.longitude};
       try{
         pending=api(path,'POST',{action:'location',live:true,...point});
         await pending;
         if(active)set(rows=>rows?.map(t=>t.id===tracking?{...t,position:{...point,live:true,at:new Date().toISOString()}}:t));
       }catch(e){if(active){locationNotice(errorText(e));stop()}}
       finally{sending=false}
     },()=>{if(active){locationNotice('Pelacakan berhenti. Periksa izin lokasi.');stop()}},{timeout:12000,maximumAge:5000});
   }
   update();
   const timer=window.setInterval(update,30000);
   const timeout=window.setTimeout(stop,900000);
   document.addEventListener('visibilitychange',stop);
   return ()=>{
     active=false;clearInterval(timer);clearTimeout(timeout);
     document.removeEventListener('visibilitychange',stop);
     set(rows=>rows?.map(t=>t.id===tracking?{...t,position:undefined}:t));
     void Promise.resolve(pending).catch(()=>{}).then(()=>api(path,'POST',{action:'stop-location'}))
       .catch(()=>locationNotice('Pembaruan berhenti. Titik terakhir dapat tersimpan hingga 15 menit.'));
   };
 },[tracking]);
 function nearby(){
   if(!navigator.geolocation){locationNotice('Lokasi tidak tersedia di perangkat ini.');return}
   locationNotice('');
   navigator.geolocation.getCurrentPosition(p=>setOrigin({lat:p.coords.latitude,lng:p.coords.longitude}),
     ()=>locationNotice('Lokasi tidak tersedia. Periksa izin perangkat.'),{timeout:10000});
 }
 function distance(t:Task){return origin&&t.pin?distanceKm(origin,t.pin):Infinity}
 const ordered=origin?tasks?.slice().sort((a,b)=>distance(a)-distance(b)):tasks;
 async function act(t:Task,action:string,data:object={}){
   wait(true);
   try{await api('/api/couriers/'+t.id,'POST',{action,...data});if(t.id===tracking)track('');await load()}
   catch(e){notify(errorText(e))}finally{wait(false)}
 }
 return <main className="jl-driver courier-desk">
  <button onClick={async()=>{try{
    if(tracking){
      track('');
      await api('/api/couriers/'+encodeURIComponent(tracking),'POST',{action:'stop-location'}).catch(()=>{});
    }
    await api('/api/logout','POST',{});location.replace('/');location.reload();
  }catch(e){notify(errorText(e))}}}>Keluar</button>
  <h1>Kunjungan {name}</h1>
  <button disabled={busy} onClick={()=>load().catch(e=>notify(errorText(e)))}>Perbarui daftar</button>
  {error&&<p role="alert">{error}</p>}
  {!tasks&&!error&&<p>Memuat tugas…</p>}{tasks?.length===0&&<p>Belum ada kunjungan aktif.</p>}
  {!!tasks?.some(t=>t.pin)&&<>
    <button disabled={busy} onClick={nearby}>Urutkan dari lokasi saya</button>
    {origin&&<button onClick={()=>setOrigin(undefined)}>Urutkan sesuai jadwal</button>}
    <small>Jarak dihitung di perangkat dari satu titik lokasi. Alamat tanpa pin ditampilkan terakhir saat diurutkan berdasarkan jarak.</small>
  </>}
  {locationError&&<p role="alert">{locationError}</p>}
  {ordered?.map(t=>{
    const destination=t.pin?t.pin.lat+','+t.pin.lng:t.address;
    const travelling=t.status.startsWith('Dalam');
    return <article className="panel" key={t.id}>
     <small>{t.id}</small><h2>{t.status}</h2>
     <strong>{new Date(t.time).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</strong>
     <p>{t.contact} · <a href={'tel:'+t.phone}>{t.phone}</a></p>
     <a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination)} target="_blank" rel="noreferrer">{t.address} ↗</a>
     {origin&&t.pin&&<p>{distance(t).toFixed(1)} km dari lokasi awal</p>}
     {t.position&&t.pin&&<p>{etaText(t.position,t.pin,Date.parse(t.position.at))}</p>}
     {travelling&&!t.arrivedAt&&tracking!==t.id&&<button disabled={busy} onClick={()=>{
       if(!navigator.geolocation){notify('Lokasi tidak tersedia di perangkat ini.');return}
       if(!confirm('Bagikan satu titik lokasi dengan pelanggan dan toko selama maksimal 15 menit?'))return;
       navigator.geolocation.getCurrentPosition(p=>act(t,'location',{lat:p.coords.latitude,lng:p.coords.longitude}),
         ()=>notify('Lokasi tidak dibagikan. Periksa izin perangkat.'),{timeout:10000});
     }}>Bagikan lokasi sekali</button>}
     {travelling&&!t.arrivedAt&&<>
       {tracking===t.id?<button onClick={()=>track('')}>Hentikan pelacakan</button>:<>
         <button disabled={busy||!!tracking} onClick={()=>{
           if(!navigator.geolocation){locationNotice('Lokasi tidak tersedia di perangkat ini.');return}
           if(confirm('Bagikan lokasi ke pelanggan dan toko setiap 30 detik selama maksimal 15 menit? Pelacakan berhenti saat tab disembunyikan.')){locationNotice('');track(t.id)}
         }}>Bagikan lokasi langsung</button>
         {t.position&&<button disabled={busy} onClick={()=>act(t,'stop-location')}>Hapus titik lokasi</button>}
       </>}
     </>}
     {travelling&&<button disabled={busy||!!t.arrivedAt} onClick={()=>act(t,'arrive')}>{t.arrivedAt?'Kedatangan tercatat':'Saya tiba di alamat'}</button>}

     <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(t,t.action,{proof:f.get('proof'),bags:Number(f.get('bags')),bagCodes:f.getAll('bagCodes')})}}>
       {t.action==='handover'&&t.bags&&<BagCheck id={t.id} count={t.bags}/>}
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
