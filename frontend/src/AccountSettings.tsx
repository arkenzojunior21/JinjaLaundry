import {useEffect,useState} from 'react';
import {api,errorText,type User} from './api';

type Address={area:string;address:string;preferred:boolean};
type Session={public_id:string;created_at:string;current:boolean};
type Managed=User&{suspended:boolean};
export function AccountSettings({user,onChange}:{user:User;onChange:(user:User)=>void}){
 const [sessions,setSessions]=useState<Session[]>([]),[addresses,setAddresses]=useState<Address[]>([]),[accounts,setAccounts]=useState<Managed[]>([]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [pushKey,setPushKey]=useState('');
 const [operations,setOperations]=useState<{gateway:number;transfers:number;late:number;approvals:number;notifications:number}|null>(null);
 const [requests,setRequests]=useState<{id:string;username:string;kind:string;note:string;response:string|null}[]>([]);
 const access=user.role==='admin'&&(!user.scopes||user.scopes.includes('access'));
 const [mail,setMail]=useState({enabled:false,email:null as string|null});
 useEffect(()=>{api<{key:string|null}>('/api/push').then(r=>setPushKey(r.key||'')).catch(e=>setMessage(errorText(e)))},[]);
 async function notify(enable:boolean){
   setBusy(true);
   try{
     if(enable && await Notification.requestPermission()!=='granted')throw new Error('Izin notifikasi belum diberikan.');
     await navigator.serviceWorker.register('/notifications.js');
     const registration=await navigator.serviceWorker.ready;
     const prior=await registration.pushManager.getSubscription();
     if(enable){
       const key=Uint8Array.from(atob(pushKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
       const sub=prior||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
       await api('/api/push','POST',sub.toJSON());
     }else{await api('/api/push','DELETE');await prior?.unsubscribe()}
     setMessage(enable?'Notifikasi pesanan aktif.':'Notifikasi dimatikan.');
   }catch(e){setMessage(errorText(e))}finally{setBusy(false)}
 }
 async function refresh(){
   setMail(await api<typeof mail>('/api/email-status'));
   if(user.role==='admin'&&(!user.scopes||user.scopes.some(s=>['finance','support'].includes(s))))setOperations(await api<NonNullable<typeof operations>>('/api/operations'));
   if(access||user.role!=='admin')setRequests(await api<typeof requests>('/api/privacy-requests'));
   const [s,a,m]=await Promise.all([api<Session[]>('/api/sessions'),user.role==='customer'?api<Address[]>('/api/addresses'):[],access?api<Managed[]>('/api/accounts'):[]]);
   setSessions(s);setAddresses(a);setAccounts(m);
 }
 useEffect(()=>{void refresh().catch(e=>setMessage(errorText(e)))},[user.id]);
 async function save(path:string,method:string,body?:object){
   setBusy(true);setMessage('');
   try{const result=await api<User>(path,method,body);if(path==='/api/profile')onChange(result);await refresh();setMessage('Perubahan tersimpan.')}
   catch(e){setMessage(errorText(e))}finally{setBusy(false)}
 }
 return <section className="panel staff-column"><h1>Pengaturan akun</h1><section><h2>Keamanan akun</h2><a href="#kata-sandi">Ganti kata sandi</a></section>
   {operations&&<section><h2>Pemeriksaan operasional</h2><p>QRIS tertahan lebih dari sehari · {operations.gateway}</p><p>Transfer menunggu verifikasi lebih dari sehari · {operations.transfers}</p><p>Persetujuan timbang lebih dari sehari · {operations.approvals}</p><p>Cucian terlambat · {operations.late}</p><p>Notifikasi gagal terkirim · {operations.notifications}</p><button onClick={()=>void refresh().catch(e=>setMessage(errorText(e)))}>Perbarui pemeriksaan</button></section>}
   {mail.enabled&&<section><h2>Email pemulihan</h2><p>{mail.email||'Belum ada email terverifikasi.'}</p>
   <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;void save('/api/request-email','POST',Object.fromEntries(new FormData(form)));form.reset()}}>
   <label>Email<input name="email" type="email" required/></label><label>Konfirmasi kata sandi<input type="password" name="currentPassword" autoComplete="current-password" required/></label><button disabled={busy}>Kirim kode verifikasi</button></form>
   <form onSubmit={e=>{e.preventDefault();void save('/api/verify-email','POST',Object.fromEntries(new FormData(e.currentTarget)))}}><label>Kode dari email<input name="code" autoComplete="one-time-code" required minLength={32} maxLength={32}/></label><button disabled={busy}>Verifikasi email</button></form></section>}
   {pushKey&&'PushManager' in window&&<section><h2>Notifikasi pesanan</h2><button disabled={busy} onClick={()=>void notify(true)}>Aktifkan di perangkat ini</button><button disabled={busy} onClick={()=>void notify(false)}>Matikan notifikasi</button></section>}
   <form onSubmit={e=>{e.preventDefault();void save('/api/profile','PATCH',{name:new FormData(e.currentTarget).get('name')})}}>
   <label>Nama lengkap<input name="name" defaultValue={user.name} required maxLength={80}/></label><button disabled={busy}>Simpan nama</button></form>
   <h2>Sesi aktif</h2>{sessions.map(s=><p key={s.public_id}>{new Date(s.created_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB · {s.current?'Perangkat ini':<button disabled={busy} onClick={()=>void save('/api/sessions/'+s.public_id,'DELETE')}>Keluarkan sesi ini</button>}</p>)}
   {user.role==='customer'&&<><h2>Alamat tersimpan</h2>{!addresses.length&&<p>Alamat dapat disimpan saat memesan penjemputan.</p>}{addresses.map(a=><form key={a.area+a.address} onSubmit={e=>{e.preventDefault();void save('/api/addresses','PATCH',{...a,newAddress:new FormData(e.currentTarget).get('address')})}}>
     <label>{a.area}{a.preferred?' · Utama':''}<input name="address" defaultValue={a.address} required maxLength={300}/></label>
     <button disabled={busy}>Simpan alamat</button>{!a.preferred&&<button type="button" disabled={busy} onClick={()=>void save('/api/addresses','PATCH',{...a,preferred:true})}>Jadikan utama</button>}
     <button type="button" disabled={busy} onClick={()=>{if(confirm('Hapus alamat ini?'))void save('/api/addresses','DELETE',a)}}>Hapus alamat</button></form>)}</>}
   {user.role==='admin'&&<><h2>Akses pengguna</h2>{accounts.filter(a=>a.role!=='admin').map(a=><form key={a.id} onSubmit={e=>{e.preventDefault();void save('/api/accounts/'+a.id+'/suspended','PATCH',{suspended:!a.suspended,reason:new FormData(e.currentTarget).get('reason')})}}>
     <strong>{a.username} · {a.role}</strong><label>Alasan perubahan akses<input name="reason" required maxLength={200}/></label><button disabled={busy}>{a.suspended?'Pulihkan akses':'Bekukan akun'}</button></form>)}</>}
   {(access||user.role!=='admin')&&<section><h2>Bantuan akun dan privasi</h2>
   <form onSubmit={e=>{e.preventDefault();void save('/api/privacy-requests','POST',Object.fromEntries(new FormData(e.currentTarget)))}}>
   <label>Jenis permintaan<select name="kind">{['Bantuan akun','Koreksi','Penghapusan'].map(k=><option key={k}>{k}</option>)}</select></label><label>Rincian<textarea name="note" maxLength={600} required/></label><button disabled={busy}>Kirim ke pengelola</button></form>
   {requests.map(r=><article key={r.id}><h3>{r.kind} · {r.username}</h3><p>{r.note}</p>{r.response?<p>{r.response}</p>:access?<form onSubmit={e=>{e.preventDefault();void save('/api/privacy-requests/'+r.id,'PATCH',Object.fromEntries(new FormData(e.currentTarget)))}}><label>Tindakan yang sudah dilakukan<textarea required name="response" maxLength={600}/></label><button disabled={busy}>Catat penyelesaian</button></form>:<p>Menunggu pengelola.</p>}</article>)}</section>}
   {message&&<p role="status">{message}</p>}</section>
}
