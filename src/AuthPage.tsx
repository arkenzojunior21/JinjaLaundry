import {useState,type FormEvent} from 'react';
import {api,errorText,type User} from './api';

export function AuthPage({register,partner,logged}:{register:boolean;partner:boolean;logged:(u:User)=>void}){
 const [name,setName]=useState('');
 const [username,setUsername]=useState(partner?'mitra1':'');
 const [password,setPassword]=useState(partner?'JinjaDemo123!':'');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function submit(event:FormEvent){
   event.preventDefault();setError('');setBusy(true);
   try {
     const result=await api<{user:User}>(register?'/api/register':'/api/login','POST',{name,username,password});
     logged(result.user);
   } catch(e){setError(errorText(e))} finally{setBusy(false)}
 }
 return <section className="auth-page">
   <aside><img src="/images/jinja-laundry-hero.webp" alt=""/></aside>
   <form onSubmit={submit}>
     <img src="/images/jinja-mark.svg" width="46" height="46" alt="JINJA"/>
     <h1>{register?'Daftar akun pelanggan':'Masuk ke JINJA'}</h1>
     <p>{register?'Simpan pesananmu dan ikuti progres cucian dari satu akun.':'Masuk untuk melanjutkan ke pesanan atau ruang kerjamu.'}</p>
     {register&&<label>Nama lengkap<input autoComplete="name" value={name} maxLength={80} required onChange={e=>setName(e.target.value)}/></label>}
     <label>Nama pengguna<input autoComplete="username" autoCapitalize="none" value={username} required minLength={register?3:1} maxLength={80} pattern={register?'[a-zA-Z0-9_]{3,40}':undefined} title={register?'3–40 huruf, angka, atau garis bawah':undefined} onChange={e=>setUsername(e.target.value)}/></label>
     <label>Kata sandi<input autoComplete={register?'new-password':'current-password'} type="password" required minLength={register?8:1} maxLength={200} placeholder={register?'Minimal 8 karakter':undefined} value={password} onChange={e=>setPassword(e.target.value)}/></label>
     {error&&<p role="alert">{error}</p>}
     <button className="primary" disabled={busy}>{busy?'Memproses…':register?'Daftar':'Masuk'}</button>
     <p>{register?'Sudah punya akun?':'Belum punya akun?'} <a href={register?'#masuk':'#daftar'}>{register?'Masuk':'Daftar sebagai pelanggan'}</a></p>
     {!register&&<details open={partner||undefined}><summary>Coba akun demo</summary><label>Pilih akun demo<select value={username} onChange={e=>{setUsername(e.target.value);setPassword('JinjaDemo123!')}}><option value="">Pilih akun</option>{['pelanggan','pelanggan2',...Array.from({length:8},(_,i)=>'mitra'+(i+1)),'admin'].map(u=><option key={u}>{u}</option>)}</select></label></details>}
   </form>
 </section>
}
