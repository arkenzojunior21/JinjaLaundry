import {useEffect,useState} from 'react';
import {api,errorText,type Shop,type Order} from './api';
import {confirmAction} from './confirmAction';

type Program={
  points:number;completed:number;code:string;linked:boolean;invited:number;
  days:number|null;nextDate:string|null;due:boolean;
  plan:{orderId:string;shopName:string;days:number;nextDate:string;paused:boolean;due:boolean}|null;
};

const formatDate=(date:string)=>new Date(date+'T00:00:00+07:00').toLocaleDateString('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'});

export function PlanStarter({orderId}:{orderId:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');
 useEffect(()=>{
   const clear=()=>setSaved('');
   window.addEventListener('jinja-plan-cancelled',clear);
   return ()=>window.removeEventListener('jinja-plan-cancelled',clear);
 },[]);
 return <details>
   <summary style={{cursor:'pointer'}}>Buat rencana laundry berkala</summary>
   <p>Satu rencana per akun. Anda akan diingatkan di halaman Pesanan saya untuk meninjau layanan dan harga. Pesanan dan pembayaran tetap perlu dikonfirmasi.</p>
   {saved?<p role="status">Rencana dibuat. <a href="#pesanan">Kelola di Pesanan saya</a></p>:
     <form className="order-filters" onSubmit={async event=>{
       event.preventDefault();
       const days=Number(new FormData(event.currentTarget).get('days'));
       setBusy(true);setError('');
       try{
         await api<Program>('/api/loyalty','PATCH',{action:'plan-create',orderId,days});
         setSaved(orderId);
         window.dispatchEvent(new Event('jinja-plan-created'));
       }catch(e){setError(errorText(e))}finally{setBusy(false)}
     }}>
       <label className="order-search">Ulangi laundry setiap<select name="days">
         {[7,14,30].map(days=><option key={days} value={days}>{days} hari</option>)}
       </select></label>
       <button disabled={busy}>Buat rencana</button>
     </form>}
   {error&&<p role="alert">{error}</p>}
 </details>;
}

export function Loyalty({shops,repeat}:{shops:Shop[];repeat:(shop:Shop,order:Order)=>void}){
 const [program,setProgram]=useState<Program>();
 const [code,setCode]=useState(()=>{
   const ref=new URLSearchParams(location.search).get('ref')??'';
   return /^[a-f0-9]{16}$/i.test(ref)?ref.toUpperCase():'';
 });
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const [loadFailed,setLoadFailed]=useState(false);
 const [retrying,setRetrying]=useState(false);
 useEffect(()=>{
   let active=true;
   const reload=()=>setRefresh(n=>n+1);
   window.addEventListener('jinja-order-updated',reload);
   window.addEventListener('jinja-plan-created',reload);
   window.addEventListener('focus',reload);
   api<Program>('/api/loyalty').then(result=>{if(active){setProgram(result);setLoadFailed(false)}})
     .catch(()=>{if(active)setLoadFailed(true)})
     .finally(()=>{if(active)setRetrying(false)});
   return ()=>{
     active=false;
     window.removeEventListener('jinja-order-updated',reload);
     window.removeEventListener('jinja-plan-created',reload);
     window.removeEventListener('focus',reload);
   };
 },[refresh]);
 async function change(body:object,feedback:string){
   setBusy(true);setMessage('');setError('');
   try{
     setProgram(await api<Program>('/api/loyalty','PATCH',body));
     setMessage(feedback);
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 const retry=loadFailed&&<p role="status">Poin dan pengingat belum dapat diperbarui. <button disabled={retrying} onClick={()=>{setRetrying(true);setRefresh(n=>n+1)}}>{retrying?'Memuat…':'Coba lagi'}</button></p>;
 if(!program)return loadFailed?<details className="loyalty-options"><summary>Poin dan pengingat laundry</summary>{retry}</details>:null;
 const link=location.origin+location.pathname+'?ref='+program.code+'#pesanan';
 const date=program.nextDate&&formatDate(program.nextDate);
 const plan=program.plan;
 async function manage(action:string){
   if(!plan)return;
   if(action==='plan-cancel'&&!await confirmAction('Batalkan rencana berkala?','Riwayat pesanan tetap tersimpan.','Batalkan rencana'))return;
   if(action==='draft'&&!await confirmAction('Buka draf dengan harga terbaru?','Draf toko ini akan diganti. Periksa kembali layanan, harga, alamat, dan jadwal. Pengingat berikutnya dijadwalkan saat draf dibuka.','Buka draf'))return;
   setBusy(true);setError('');setMessage('');
   try{
     const order=action==='draft'?await api<Order>('/api/orders/'+encodeURIComponent(plan.orderId)):null;
     const shop=shops.find(s=>s.active&&s.id===order?.shopId);
     if(order&&(!shop||order.status!=='Selesai'||!order.items.some(i=>shop.services.some(s=>s.available&&s.id===i.serviceId&&s.unit===i.unit))))
       throw new Error('Toko atau layanan sebelumnya tidak tersedia. Pilih toko lain atau lewati jadwal ini.');
     setProgram(await api<Program>('/api/loyalty','PATCH',{action:order?'plan-next':action,orderId:plan.orderId}));
     if(action==='plan-cancel')window.dispatchEvent(new Event('jinja-plan-cancelled'));
     if(order&&shop)repeat(shop,order);
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <>
 {plan&&<section className="panel" style={{marginBottom:16,overflowWrap:'anywhere'}}>
   <strong>Rencana laundry · {plan.shopName} · Setiap {plan.days} hari</strong>
   <p>{plan.paused?'Dijeda':plan.due?'Saatnya meninjau pesanan ulang':'Jadwal berikutnya '+formatDate(plan.nextDate)+' (WIB)'} · <a href={'#pesanan/'+encodeURIComponent(plan.orderId)}>Pesanan acuan</a></p>
   <p>Periksa harga setiap kali memesan. Tidak ada pembayaran otomatis.</p>
   {plan.due&&<><button disabled={busy} className="primary" onClick={()=>void manage('draft')}>Buka draf pesanan</button>
     <button disabled={busy} onClick={()=>void manage('plan-next')}>Lewati kali ini</button></>}
   <button disabled={busy} onClick={()=>void manage(plan.paused?'plan-resume':'plan-pause')}>{plan.paused?'Lanjutkan rencana':'Jeda rencana'}</button>
   <button disabled={busy} onClick={()=>void manage('plan-cancel')}>Batalkan rencana</button>
 </section>}
 {error&&<p role="alert">{error}</p>}
 <details className="loyalty-options" open={program.due||(!program.linked&&!!new URLSearchParams(location.search).get('ref'))}>
   <summary style={{cursor:'pointer'}}><strong>{program.points} poin demo</strong> · Ajak teman dan atur pengingat
     {program.due&&<strong> · Saatnya mencuci</strong>}</summary>
   {retry}
   <p>{program.completed} pesanan selesai × 10 poin. Poin demo tidak dapat diuangkan atau dipakai untuk membayar.</p>
   <form className="order-filters" onSubmit={event=>{
     event.preventDefault();
     const days=Number(new FormData(event.currentTarget).get('days'))||null;
     void change({action:'reminder',days},days?'Pengingat disimpan.':'Pengingat dinonaktifkan.');
   }}>
     <label className="order-search">Pengingat di halaman Pesanan saya
       <select name="days" key={program.days} defaultValue={program.days??0}>
         <option value="0">Nonaktif</option>
         {[7,14,30].map(days=><option key={days} value={days}>Setiap {days} hari</option>)}
       </select>
     </label>
     <button disabled={busy}>Simpan pengingat</button>
     {program.due&&<button type="button" disabled={busy} onClick={()=>void change({action:'acknowledge'},'Pengingat berikutnya dijadwalkan.')}>Sudah mencuci</button>}
   </form>
   {date&&<p role="status">{program.due?'Saatnya mencuci. Jadwal':'Pengingat berikutnya pada'} {date} (WIB).</p>}
   <p>Kode Anda <strong>{program.code}</strong> · {program.invited} teman terhubung</p>
   <button type="button" onClick={async()=>{
     setError('');
     try{await navigator.clipboard.writeText(link);setMessage('Tautan undangan disalin.')}
     catch{setMessage('Salin tautan undangan ini secara manual. '+link)}
   }}>Salin tautan undangan</button>
   {program.linked?<p>Akun sudah terhubung ke kode teman.</p>:<form className="order-filters" style={{marginTop:12}} onSubmit={async event=>{
     event.preventDefault();
     if(await confirmAction('Hubungkan kode teman?',code+' akan terhubung ke akun Anda dan tidak dapat diganti.','Hubungkan'))
       await change({action:'refer',code},'Kode teman berhasil dihubungkan.');
   }}>
     <label className="order-search">Kode teman<input value={code} onChange={e=>setCode(e.target.value.trim().toUpperCase())} required maxLength={16} pattern="[A-F0-9]{16}"/></label>
     <button disabled={busy}>Hubungkan kode</button>
   </form>}
   {message&&<p role="status" style={{overflowWrap:'anywhere'}}>{message}</p>}
 </details></>;
}
