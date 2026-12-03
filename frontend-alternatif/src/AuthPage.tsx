import {useState,type FormEvent} from 'react';
import './auth.css';
import {api,errorText,type User} from './api';

export function AuthPage({demo,register,partner,merchant,logged}:{demo:boolean;register:boolean;partner:boolean;merchant:boolean;logged:(u:User)=>void}){
 const [name,setName]=useState('');
 const [username,setUsername]=useState(demo&&partner&&!register?'mitra1':'');
 const [password,setPassword]=useState(demo&&partner&&!register?'JinjaDemo123!':'');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function submit(event:FormEvent){
   event.preventDefault();setError('');setBusy(true);
   try {
     const fields = new FormData(event.currentTarget as HTMLFormElement);
     const storeFields = merchant ? {...Object.fromEntries(fields),lat:Number(fields.get('lat')),lng:Number(fields.get('lng'))} : {};
     const result=await api<{user:User}>(merchant?'/api/register-partner':register?'/api/register':'/api/login','POST',{...storeFields,name,username,password});
     logged(result.user);
   } catch(e){setError(errorText(e))} finally{setBusy(false)}
 }
 return <section className="auth-page">
   <aside className="tide-auth-art" aria-hidden="true"><img src="/images/shop-1.webp" alt=""/></aside>
   <form onSubmit={submit}>
     <h1>{merchant?'Daftarkan toko laundry':register?'Daftar akun pelanggan':'Masuk ke JINJA'}</h1>
     <p>{merchant?'Buat akun pemilik dan tentukan lokasi tokomu di peta Surabaya.':register?'Simpan pesananmu dan ikuti progres cucian dari satu akun.':'Masuk untuk melanjutkan ke pesanan atau ruang kerjamu.'}</p>
     {register&&<label>Nama lengkap<input autoComplete="name" value={name} maxLength={80} required onChange={e=>setName(e.target.value)}/></label>}
     {merchant&&<fieldset className="partner-fields"><legend>Profil toko</legend>
       {[['store','Nama toko'],['area','Kecamatan'],['address','Alamat toko'],['hours','Jam buka']].map(([key,label])=><label key={key}>{label}<input name={key} required maxLength={100}/></label>)}
       <label>Lintang<input type="number" name="lat" step="any" min="-90" max="90" required placeholder="-7.2783"/></label>
       <label>Bujur<input type="number" name="lng" step="any" min="-180" max="180" required placeholder="112.7525"/></label>
     </fieldset>}
     <label>Nama pengguna<input autoComplete="username" autoCapitalize="none" value={username} required minLength={register?3:1} maxLength={80} pattern={register?'[a-zA-Z0-9_]{3,40}':undefined} title={register?'3–40 huruf, angka, atau garis bawah':undefined} onChange={e=>setUsername(e.target.value)}/></label>
     <label>Kata sandi<input autoComplete={register?'new-password':'current-password'} type="password" required minLength={register?8:1} maxLength={200} placeholder={register?'Minimal 8 karakter':undefined} value={password} onChange={e=>setPassword(e.target.value)}/></label>
     {error&&<p role="alert">{error}</p>}
     <button className="primary" disabled={busy}>{busy?'Memproses…':register?'Daftar':'Masuk'}</button>
     <p>{register?'Sudah punya akun?':'Belum punya akun?'} <a href={register?'#masuk':'#daftar'}>{register?'Masuk':'Daftar sebagai pelanggan'}</a></p>
     {!merchant&&<a href="#daftar-mitra">Daftarkan toko laundry</a>}
     {demo&&!register&&<details open={partner||undefined}><summary>Coba akun demo</summary><label>Pilih akun demo<select value={username} onChange={e=>{setUsername(e.target.value);setPassword('JinjaDemo123!')}}><option value="">Pilih akun</option>{['pelanggan','pelanggan2',...Array.from({length:8},(_,i)=>'mitra'+(i+1)),'admin'].map(u=><option key={u}>{u}</option>)}</select></label></details>}
   </form>
 </section>
}
