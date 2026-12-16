import {confirmAction} from './confirmAction';
import {useEffect,useState} from 'react';
import {api,errorText,type User} from './api';

// Data profil yang sedang diedit disimpan sementara sampai pengguna memilih Simpan.
export function ProfileBio({user,onChange,email}:{user:User;email?:string|null;onChange:(u:User)=>void}){
 const [profile,setProfile]=useState<{phone:string;photo:string}|null>(null);
 const [retry,setRetry]=useState(0);
 const [photo,setPhoto]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
   let active=true;setMessage('');
   api<{phone:string;photo:string}>('/api/profile').then(p=>{if(active)setProfile(p)}).catch(e=>{if(active)setMessage(errorText(e))});
   return ()=>{active=false};
 },[user.id,retry]);
 const image=photo??profile?.photo;
 const initials=user.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 // Baca berkas lokal untuk pratinjau. Server juga memeriksa format dan batas ukuran melalui readPhoto.
 async function choose(file?:File){
   if(!file)return;
   if(file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){setMessage('Pilih foto JPG, PNG, atau WebP hingga 2 MB.');return}
   setBusy(true);setMessage('');
   const reader=new FileReader();
   reader.onload=()=>setPhoto(String(reader.result));
   reader.onerror=()=>setMessage('Foto gagal dibaca.');
   reader.onloadend=()=>setBusy(false);
   reader.readAsDataURL(file);
 }
 return <section id="akun-biodata" tabIndex={-1} className="profile-bio"><header className="profile-identity">
   <div className="profile-avatar">{image?<img src={image} alt="Foto profil"/>:<span aria-hidden="true">{initials}</span>}</div>
   <div><h2>{user.name}</h2><p>@{user.username}</p><small>{user.role==='admin'?(user.scopes?'Admin':'Super Admin'):user.role==='partner'?'Mitra':user.role==='courier'?'Kurir':'Pelanggan'}</small></div>
 </header>
 {email&&<div className="profile-email"><strong>Email</strong><p>{email}</p></div>}
 {!profile&&(message?<button type="button" onClick={()=>setRetry(n=>n+1)}>Muat ulang biodata</button>:<p role="status">Memuat biodata…</p>)}
 {profile&&<form onSubmit={async e=>{
   e.preventDefault();const values=new FormData(e.currentTarget);const phone=String(values.get('phone')||'').trim();
   setBusy(true);setMessage('');
   try{const result=await api<User>('/api/profile','PATCH',{name:values.get('name'),phone,...(photo!==null?{photo}:{})});
     onChange(result);setProfile({phone,photo:photo??profile.photo});setPhoto(null);setMessage('Biodata tersimpan.');
   }catch(err){setMessage(errorText(err))}finally{setBusy(false)}
 }}>
 <h3>Biodata</h3>
 <label>Nama lengkap<input name="name" autoComplete="name" defaultValue={user.name} required maxLength={80}/></label>
 <label>Nomor telepon<input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} placeholder="08…" maxLength={24}/></label>
 <details><summary>Ubah foto profil</summary><label>Foto profil (opsional)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>void choose(e.target.files?.[0])}/></label>
 <small>JPG, PNG, atau WebP hingga 2 MB.</small>{image&&<button type="button" disabled={busy} onClick={async e=>{const input=e.currentTarget.form?.querySelector('input[type=file]') as HTMLInputElement|null;if(await confirmAction('Hapus foto profil?', 'Inisial akan menggantikan foto setelah kamu menyimpan biodata.')){setPhoto('');if(input)input.value=''}}}>Hapus foto</button>}</details>
 <button className="primary" disabled={busy}>Simpan biodata</button>
 </form>}
 {message&&<p role="status">{message}</p>}
 </section>
}
