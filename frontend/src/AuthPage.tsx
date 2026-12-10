import {useState,useEffect,type FormEvent} from 'react';
import {Eye,EyeOff,ArrowLeft} from 'lucide-react';
import './auth.css';
import {api,errorText,type User} from './api';

export function ChangePassword({onChanged,recovery=false,signedIn,onLogin}:{onChanged:()=>void;recovery?:boolean;signedIn:boolean;onLogin:()=>void}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [emailRecovery,setEmailRecovery]=useState(false);
 useEffect(()=>{if(recovery)void api<{enabled:boolean}>('/api/email-status').then(s=>setEmailRecovery(s.enabled)).catch(()=>{})},[recovery]);
 async function change(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const fields=new FormData(event.currentTarget);
   setBusy(true);
   setError('');
   try{
     await api(recovery?'/api/reset-password':'/api/change-password','POST',Object.fromEntries(fields));
     onChanged();
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <section className="auth-page"><header className="account-intro"><h1>{recovery?'Pulihkan akun':'Ganti kata sandi'}</h1>
   <p>Setelah kata sandi diganti, masuk kembali di perangkat yang ingin digunakan.</p></header>
   <nav className="password-methods" aria-label="Cara mengganti kata sandi">
     <a href="#kata-sandi" aria-current={!recovery?'page':undefined}>Saya ingat kata sandi lama</a>
     <a href="#pulihkan-akun" aria-current={recovery?'page':undefined}>Gunakan kode pemulihan</a>
   </nav>
   {recovery&&<p>{emailRecovery?'Minta kode melalui email pemulihan yang sudah terverifikasi.':'Hubungi pengelola untuk mendapatkan kode pemulihan setelah kepemilikan akun diperiksa.'} Kode berlaku 15 menit.</p>}
   {recovery&&emailRecovery&&<form onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api('/api/request-recovery','POST',Object.fromEntries(new FormData(e.currentTarget)));setError('Jika akun memiliki email terverifikasi, periksa kotak masuk.')}catch(err){setError(errorText(err))}finally{setBusy(false)}}}><label>Nama pengguna<input name="username" required/></label><button disabled={busy}>Kirim kode ke email pemulihan</button></form>}
   {!recovery&&!signedIn?<button className="primary" onClick={onLogin}>Masuk dengan kata sandi lama</button>:<form onSubmit={change}>{recovery?<label>Kode pemulihan<input name="code" autoComplete="one-time-code" spellCheck={false} required minLength={64} maxLength={64}/></label>:
   <label>Kata sandi saat ini<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={200}/></label>}
   <label>Kata sandi baru (minimal 15 karakter)<input name="newPassword" type="password" autoComplete="new-password" required minLength={15} maxLength={200}/></label>
   {error&&<p role="alert">{error}</p>}<button className="primary" disabled={busy}>Simpan kata sandi</button></form>}</section>;
}

export function AuthPage({demo,register,partner,merchant,logged}:{demo:boolean;register:boolean;partner:boolean;merchant:boolean;logged:(u:User)=>void}){
 const [demoAccounts,setDemoAccounts]=useState<User[]>([]);
 useEffect(()=>{
   if(!demo||register)return;
   let active=true;
   api<User[]>('/api/accounts').then(rows=>{if(active)setDemoAccounts(rows)}).catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[demo,register]);
 const [name,setName]=useState('');
 const [username,setUsername]=useState(demo&&partner&&!register?'mitra1':'');
 const [password,setPassword]=useState(demo&&partner&&!register?'JinjaDemo123!':'');
 const [visible,setVisible]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function submit(event:FormEvent){
   event.preventDefault();setError('');setBusy(true);
   try {
     const fields = new FormData(event.currentTarget as HTMLFormElement);
     const storeFields = merchant ? {...Object.fromEntries(fields),lat:Number(fields.get('lat')),lng:Number(fields.get('lng'))} : {};
     const result=await api<{user:User}>(merchant?'/api/register-partner':register?'/api/register':'/api/login','POST',{...storeFields,name,username,password,otp:fields.get('otp')});
     logged(result.user);
   } catch(e){setError(errorText(e))} finally{setBusy(false)}
 }
 return <section className={register?"auth-page":"auth-page login-page"}>
   <header className="account-intro">
     <a href="#"><ArrowLeft size={15}/> Beranda</a>
     <h1>{merchant?'Daftarkan toko Anda.':register?'Buat akun pelanggan.':'Masuk ke JINJA.'}</h1>
     <p>{merchant?'Lengkapi akun pemilik dan lokasi toko di Surabaya.':register?'Satu akun untuk memesan, melihat nota, dan mengikuti progres cucian.':'Akses pesanan, nota pembayaran, atau ruang kerja toko Anda.'}</p>
     <img src={merchant?'/images/shop-1.webp':register?'/images/courtyard.webp':'/images/folded-laundry.webp'} alt="" />
   </header>
   <form onSubmit={submit} aria-label={register?'Formulir pendaftaran':'Formulir masuk'}>
     {register&&<label>Nama lengkap<input autoComplete="name" value={name} maxLength={80} required onChange={e=>setName(e.target.value)}/></label>}
     <label>Nama pengguna<input autoComplete="username" autoCapitalize="none" value={username} required minLength={register?3:1} maxLength={80} pattern={register?'[a-zA-Z0-9_]{3,40}':undefined} title={register?'3–40 huruf, angka, atau garis bawah':undefined} onChange={e=>setUsername(e.target.value)}/></label>
     <label htmlFor="account-password">Kata sandi</label><div className="password-field"><input id="account-password" autoComplete={register?'new-password':'current-password'} type={visible?'text':'password'} required minLength={register?15:1} maxLength={200} placeholder={register?'Minimal 15 karakter':undefined} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={visible?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
     {merchant&&<fieldset className="partner-fields"><legend>Profil toko</legend>
       {[['store','Nama toko'],['area','Kecamatan'],['address','Alamat toko'],['hours','Jam buka']].map(([key,label])=><label key={key}>{label}<input name={key} required maxLength={100}/></label>)}
       <label>Lintang<input type="number" name="lat" step="any" min="-90" max="90" required placeholder="-7.2783"/></label>
       <label>Bujur<input type="number" name="lng" step="any" min="-180" max="180" required placeholder="112.7525"/></label>
     </fieldset>}
     {error&&<p role="alert">{error}</p>}
     <button className="primary" disabled={busy}>{busy?'Memproses…':register?'Daftar':'Masuk'}</button>
     <p>{register?'Sudah punya akun?':'Belum punya akun?'} <a href={register?'#masuk':'#daftar'}>{register?'Masuk':'Daftar sebagai pelanggan'}</a></p>
     {!merchant&&<a href="#daftar-mitra">Daftarkan toko laundry</a>}
     {!register&&<><a href="#pulihkan-akun">Lupa kata sandi?</a>{!demo&&<details><summary>Autentikator admin</summary><label>Kode 6 digit<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}/></label></details>}</>}
     {demo&&!register&&<details open={partner||undefined}><summary>Coba akun demo</summary><label>Pilih akun demo<select value={username} onChange={e=>{setUsername(e.target.value);setPassword('JinjaDemo123!')}}><option value="">Pilih akun</option>{demoAccounts.map(u=><option key={u.id} value={u.username}>{u.username}</option>)}</select></label></details>}
   </form>
 </section>
}
