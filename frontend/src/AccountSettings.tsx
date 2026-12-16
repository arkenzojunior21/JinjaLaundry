import {Appearance} from './Appearance';
import {Sessions,NotificationPreferences} from './Preferences';
import {confirmAction} from './confirmAction';
import {ProfileBio} from './ProfileBio';
import {useEffect,useState} from 'react';
import './account-settings.css';
import {api,errorText,type User} from './api';

type Address={area:string;address:string;preferred:boolean};
type Props={user:User;onChange:(user:User)=>void;page:'profile'|'settings'};

export function AccountSettings(props:Props){
 return <AccountPanel key={props.user.id+'-'+props.page} {...props}/>;
}

export function ShopAccountSettings(){
 return <section className="staff-card account-settings">
   <h2>Akun</h2>
   <nav className="account-shortcuts" aria-label="Akun mitra">
     <a href="#akun-login">Akun login</a>
   </nav>
 </section>;
}

function AccountPanel({user,onChange,page}:Props){
 const profile=page==='profile';
 const [addresses,setAddresses]=useState<Address[]|null>(null);
 const [loadError,setLoadError]=useState('');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [pushKey,setPushKey]=useState('');
 const [requests,setRequests]=useState<{id:string;username:string;kind:string;note:string;response:string|null}[]>([]);
 const [mail,setMail]=useState<{enabled:boolean;email:string|null;pending:string|null}|null>(null);
 useEffect(()=>{if(profile||user.role==='admin')return;api<{key:string|null}>('/api/push').then(r=>setPushKey(r.key||'')).catch(e=>setMessage(errorText(e)))},[profile,user.role]);
 // Notifikasi perangkat memerlukan izin pengguna dan langganan browser.
 async function notify(enable:boolean){
   if(!enable&&!await confirmAction('Matikan notifikasi?', 'Perangkat ini tidak akan menerima notifikasi pesanan lagi.', 'Ya, matikan'))return;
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
 // Baca ulang data akun setelah perubahan agar layar sesuai dengan data di server.
 async function refresh(){
   setLoadError('');
   setMail(await api<typeof mail>('/api/email-status'));
   if(!profile&&user.role!=='admin')setRequests(await api<typeof requests>('/api/privacy-requests'));
   if(profile&&user.role==='customer')setAddresses(await api<Address[]>('/api/addresses'));
 }
 useEffect(()=>{void refresh().catch(e=>setLoadError(errorText(e)))},[user.id]);
 // Satukan proses simpan dan penanganan kesalahan dari beberapa formulir pengaturan.
 async function save(path:string,method:string,body?:object){
   setBusy(true);setMessage('');
   try{await api(path,method,body);setMessage('Perubahan tersimpan.');await refresh().catch(e=>setLoadError(errorText(e)));return true}
   catch(e){setMessage(errorText(e));return false}finally{setBusy(false)}
 }

 const feedback=<>
   {loadError&&<div role="alert">{loadError} <button type="button" onClick={()=>void refresh().catch(e=>setLoadError(errorText(e)))}>Muat ulang</button></div>}
   {message&&<p role="status">{message}</p>}
 </>;
 return <section className="panel staff-column account-settings">
   <header>
     <h1>{profile?(user.role==='partner'?'Akun login':'Profil saya'):'Pengaturan akun'}</h1>
     {user.role==='partner'?<nav className="account-shortcuts" aria-label="Navigasi akun">
       <a href={profile?'#pengaturan':'#akun-login'}>{profile?'Pengaturan akun':'Akun login'}</a>
       <a href="#toko-saya">Kembali ke Toko saya</a>
     </nav>:<a href={profile?'#pengaturan':'#profil'}>{profile?'Pengaturan akun':'Profil saya'}</a>}
   </header>
   {profile?<div className={'profile-layout'+(user.role==='customer'?'':' profile-single')}>
     <ProfileBio user={user} onChange={onChange} email={mail?.email}/>
     {user.role==='customer'?<div className="profile-options">
   <section id="akun-alamat" tabIndex={-1}><h2>Alamat penjemputan</h2>
   {addresses===null&&!loadError&&<p role="status">Memuat alamat…</p>}{addresses?.length===0&&<p>Belum ada alamat tersimpan.</p>}
   {addresses?.map(a=><article className="profile-address" key={a.area+a.address}><strong>{a.area}</strong>{a.preferred&&<small>Alamat utama</small>}<p>{a.address}</p>
     <details><summary>Kelola alamat</summary><form onSubmit={e=>{e.preventDefault();void save('/api/addresses','PATCH',{area:a.area,address:a.address,newAddress:new FormData(e.currentTarget).get('address')})}}>
     <label>Alamat lengkap<input name="address" defaultValue={a.address} required maxLength={300}/></label>
     <button disabled={busy}>Simpan alamat</button>{!a.preferred&&<button type="button" disabled={busy} onClick={()=>void save('/api/addresses','PATCH',{...a,preferred:true})}>Jadikan utama</button>}
     <button type="button" disabled={busy} onClick={async()=>{if(await confirmAction('Hapus alamat di '+a.area+'?',a.address+' akan dihapus dari daftar alamat penjemputan.'))void save('/api/addresses','DELETE',a)}}>Hapus alamat</button></form></details></article>)}
   <details><summary>Tambah alamat</summary><form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
     if(await save('/api/addresses','POST',{area:data.get('area'),address:data.get('address'),preferred:data.has('preferred')}))form.reset()}}>
     <label>Kecamatan<input name="area" maxLength={160} required/></label><label>Alamat lengkap<textarea name="address" autoComplete="street-address" required maxLength={300}/></label>
     {!!addresses?.length&&<label className="profile-check"><input type="checkbox" name="preferred"/>Jadikan alamat utama</label>}<button disabled={busy}>Simpan alamat baru</button></form></details></section>

       {feedback}
     </div>:feedback}
   </div>:<div className="profile-layout settings-layout">
     <div className="profile-options">
   <section id="akun-keamanan" tabIndex={-1}><h2>Keamanan akun</h2><a href="#kata-sandi">Ganti kata sandi</a>{mail?.email&&<p>Email pemulihan · {mail.email}</p>}</section>
   <Sessions key={user.id}/>
   {mail?.enabled&&!mail.email&&<section><h2>Tambahkan email</h2>
   {mail.pending&&<><p>Kode verifikasi sudah dikirim ke <strong>{mail.pending}</strong>. Masukkan kode dari email tersebut.</p><form onSubmit={e=>{e.preventDefault();void save('/api/verify-email','POST',Object.fromEntries(new FormData(e.currentTarget)))}}><label>Kode dari email<input name="code" autoComplete="one-time-code" required minLength={32} maxLength={32}/></label><button disabled={busy}>Verifikasi email</button></form></>}
   <details key={mail.pending||'request'}><summary>{mail.pending?'Kirim ulang kode':'Tambahkan email untuk pemulihan akun'}</summary>
   <form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;if(await save('/api/request-email','POST',Object.fromEntries(new FormData(form))))form.reset()}}>
   <label>Email<input name="email" type="email" defaultValue={mail.pending||''} autoComplete="email" required/></label><label>Konfirmasi kata sandi<input type="password" name="currentPassword" autoComplete="current-password" required/></label><button disabled={busy}>Kirim kode verifikasi</button></form>
   </details></section>}

     </div>
     <div className="profile-options">
       <Appearance/>
   {user.role!=='admin'&&<NotificationPreferences key={'preferences-'+user.id}/>}
   {user.role!=='admin'&&pushKey&&'PushManager' in window&&<section><h2>Notifikasi pesanan</h2><button disabled={busy} onClick={()=>void notify(true)}>Aktifkan di perangkat ini</button><button disabled={busy} onClick={()=>void notify(false)}>Matikan notifikasi</button></section>}
   {(user.role!=='admin')&&<details><summary>Bantuan akun dan privasi</summary>
   <form onSubmit={async e=>{
     e.preventDefault();
     const data=new FormData(e.currentTarget);
     if(data.get('kind')==='Penghapusan'&&!await confirmAction('Kirim permintaan penghapusan?', 'Pengelola akan meninjau permintaanmu. Data belum langsung dihapus.', 'Ya, kirim'))return;
     void save('/api/privacy-requests','POST',Object.fromEntries(data));
   }}>
   <label>Jenis permintaan<select name="kind">{['Bantuan akun','Koreksi','Penghapusan'].map(k=><option key={k}>{k}</option>)}</select></label><label>Rincian<textarea name="note" maxLength={600} required/></label><button disabled={busy}>Kirim ke pengelola</button></form>
   {requests.map(r=><article key={r.id}><h3>{r.kind} · {r.username}</h3><p>{r.note}</p>{r.response?<p>{r.response}</p>:<p>Menunggu pengelola.</p>}</article>)}</details>}

     </div>
     {feedback}
   </div>}
 </section>;
}
