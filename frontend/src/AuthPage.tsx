import {useState,useEffect,type FormEvent} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import './auth.css';
import {ShopLocation} from './ShopLocation';
import {OpeningHours} from './ScheduleFields';
import {api,errorText,type User} from './api';

// Tampilan ubah kata sandi juga menangani pemulihan. Periksa nilai recovery saat menelusuri perbedaannya.
export function ChangePassword({onChanged,recovery=false,token='',signedIn,onLogin}:{token?:string;onChanged:()=>void;recovery?:boolean;signedIn:boolean;onLogin:()=>void}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [emailRecovery,setEmailRecovery]=useState<boolean|null>(null),[mailpit,setMailpit]=useState(false);
 const [submitted,setSubmitted]=useState(false),[manual,setManual]=useState(false);
 useEffect(()=>{if(recovery)void api<{enabled:boolean;mailpit:boolean}>('/api/email-status').then(s=>{setEmailRecovery(s.enabled);setMailpit(s.mailpit)}).catch(()=>{setEmailRecovery(false);setError('Pengaturan email gagal dimuat. Muat ulang untuk mencoba lagi.')})},[recovery]);
 async function change(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const fields=new FormData(event.currentTarget);
   setBusy(true);
   setError('');
   try{
     if(recovery&&fields.get('newPassword')!==fields.get('confirmPassword'))throw new Error('Kedua kata sandi harus sama.');
     await api(recovery?'/api/reset-password':'/api/change-password','POST',Object.fromEntries(fields));
     onChanged();
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <section className="auth-page"><header className="account-intro"><h1>{recovery?'Pulihkan akun':'Ganti kata sandi'}</h1>
   <p>{recovery&&!token?'Masukkan email untuk menerima tautan pemulihan akun.':'Setelah kata sandi diganti, masuk kembali di perangkat yang ingin digunakan.'}</p></header>
   <div className="password-panel">
   <nav className="password-methods" aria-label="Cara mengganti kata sandi">
     <a href="#kata-sandi" aria-current={!recovery?'page':undefined}>Saya ingat kata sandi lama</a>
     <a href="#pulihkan-akun" aria-current={recovery?'page':undefined}>Lupa kata sandi</a>
   </nav>
   {recovery&&!token&&emailRecovery===null&&<p role="status">Memuat pilihan pemulihan…</p>}
   {recovery&&!token&&emailRecovery===false&&<p role="status">Pemulihan melalui email belum tersedia di server ini.</p>}
   {recovery&&!token&&emailRecovery&&!manual&&<form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await api('/api/request-recovery','POST',Object.fromEntries(new FormData(e.currentTarget)));setSubmitted(true)}catch(err){setError(errorText(err))}finally{setBusy(false)}}}>
     <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label><button disabled={busy}>Kirim tautan pemulihan</button>
     {submitted&&<p role="status">Jika email ini terhubung ke akun, periksa kotak masuk. Tautan berlaku 15 menit.</p>}
   </form>}
   {recovery&&!token&&!manual&&mailpit&&['localhost','127.0.0.1'].includes(location.hostname)&&<a href="http://127.0.0.1:8025" target="_blank" rel="noreferrer">Buka kotak masuk Mailpit lokal</a>}
   {recovery&&!token&&emailRecovery!==null&&<button type="button" aria-expanded={manual} onClick={()=>{setManual(!manual);setError('')}}>{manual?'Tutup formulir kode':'Saya punya kode dari pengelola'}</button>}
   {!recovery&&!signedIn?<button className="primary" onClick={onLogin}>Masuk dengan kata sandi lama</button>:(!recovery||token||manual)&&<form onSubmit={change}>{recovery?(token?<input type="hidden" name="code" value={token}/>:<label>Kode dari pengelola<input name="code" autoComplete="one-time-code" required minLength={64} maxLength={64}/></label>):
   <label>Kata sandi saat ini<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={200}/></label>}
   <label>Kata sandi baru (minimal 8 karakter)<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={200}/></label>
   {recovery&&<label>Ulangi kata sandi baru<input name="confirmPassword" type="password" autoComplete="new-password" required maxLength={200}/></label>}
   <button className="primary" disabled={busy}>Simpan kata sandi</button></form>}{error&&<p role="alert">{error} {token&&<a href="#pulihkan-akun">Minta tautan baru</a>}</p>}</div></section>;
}

// Mode masuk, daftar pelanggan dan daftar mitra berbagi komponen tampilan.
export function AuthPage({demo,register,partner,merchant,logged}:{demo:boolean;register:boolean;partner:boolean;merchant:boolean;logged:(u:User,registered?:boolean)=>void}){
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
 const [sentTo,setSentTo]=useState('');
 const [mailReady,setMailReady]=useState<boolean|null>(null);
 useEffect(()=>{
   if(register)void api<{enabled:boolean}>('/api/email-status')
     .then(status=>setMailReady(status.enabled)).catch(()=>setMailReady(null));
 },[register]);
 const [code,setCode]=useState('');
 const [wait,setWait]=useState(0);
 useEffect(()=>{
   if(!wait)return;
   const timer=setTimeout(()=>setWait(wait-1),1000);
   return ()=>clearTimeout(timer);
 },[wait]);
 async function sendCode(email:string){
   setBusy(true);setError('');
   try{
     await api('/api/signup-code','POST',{email});
     setSentTo(email);setCode('');setWait(60);
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 const [visible,setVisible]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 // Cegah submit bawaan browser agar respons API dapat ditampilkan tanpa kehilangan halaman.
 async function submit(event:FormEvent){
   event.preventDefault();setError('');setBusy(true);
   try {
     const fields = new FormData(event.currentTarget as HTMLFormElement);
     if(merchant&&!fields.has('lat'))throw new Error('Konfirmasi titik dan alamat toko sebelum mendaftar.');
     if(register&&!sentTo){await sendCode(String(fields.get('email')));return}
     const storeFields = merchant ? {...Object.fromEntries(fields),lat:Number(fields.get('lat')),lng:Number(fields.get('lng'))} : {};
     const result=await api<{user:User}>(merchant?'/api/register-partner':register?'/api/register':'/api/login','POST',{...storeFields,name,username,password,...(register?{email:sentTo,code}:{})});
     logged(result.user,register);
   } catch(e){setError(errorText(e))} finally{setBusy(false)}
 }
 if(register&&mailReady===false)return <section className="auth-page register-page">
   <header className="account-intro">
     <h1>Pendaftaran sementara ditutup</h1>
     <p role="status">Layanan verifikasi email belum aktif. Silakan coba lagi nanti.</p>
     <a href="#masuk">Sudah punya akun? Masuk</a>
   </header>
 </section>;
 return <section className={register?"auth-page register-page":"auth-page login-page"}>
   <header className="account-intro">
     <h1>{merchant?'Daftarkan toko Anda.':register?'Buat akun pelanggan.':'Masuk ke JINJA.'}</h1>
     <p>{merchant?'Lengkapi akun pemilik dan lokasi toko di Surabaya.':register?'Satu akun untuk memesan, melihat nota, dan mengikuti progres cucian.':'Akses pesanan, nota pembayaran, atau ruang kerja toko Anda.'}</p>
     <img src={merchant?'/images/shop-1.webp':register?'/images/courtyard.webp':'/images/folded-laundry.webp'} alt="" />
   </header>
   <form onSubmit={submit} aria-label={register?'Formulir pendaftaran':'Formulir masuk'}>
     {register&&<label>Nama lengkap<input autoComplete="name" value={name} maxLength={80} required onChange={e=>setName(e.target.value)}/></label>}
     {register&&<label>Email (wajib)<input required type="email" name="email" autoComplete="email" maxLength={254} readOnly={busy||!!sentTo}/><small>Kami akan mengirim kode verifikasi ke alamat ini.</small></label>}
     <label>{register?'Nama pengguna':'Nama pengguna atau email'}<input autoComplete="username" autoCapitalize="none" value={username} required minLength={register?3:1} maxLength={register?40:254} pattern={register?'[a-zA-Z0-9_]{3,40}':undefined} title={register?'3–40 huruf, angka, atau garis bawah':undefined} onChange={e=>setUsername(e.target.value)}/></label>
     <label htmlFor="account-password">Kata sandi</label><div className="password-field"><input id="account-password" autoComplete={register?'new-password':'current-password'} type={visible?'text':'password'} required minLength={register?8:1} maxLength={200} placeholder={register?'Minimal 8 karakter':undefined} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={visible?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
     {merchant&&<fieldset className="partner-fields"><legend>Profil toko</legend>
       <label>Nama toko<input name="store" required maxLength={100}/></label>
       <OpeningHours/>
       <ShopLocation/>
     </fieldset>}
     {error&&<p role="alert">{error}</p>}
     {register&&sentTo&&<>
       <p role="status">Kode dikirim ke {sentTo}. Berlaku 10 menit. Periksa juga folder spam.</p>
       <label>Kode verifikasi<input autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" maxLength={8} placeholder="8 digit" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>
       <button type="button" disabled={busy||wait>0} onClick={()=>sendCode(sentTo)}>Kirim ulang{wait?' ('+wait+' detik)':''}</button>
       <button type="button" disabled={busy} onClick={()=>{setSentTo('');setCode('');setError('')}}>Ubah email</button>
     </>}
     <button className="primary" disabled={busy}>{busy?'Memproses…':register?(sentTo?'Verifikasi dan daftar':'Kirim kode verifikasi'):'Masuk'}</button>
     <p>{register?'Sudah punya akun?':'Belum punya akun?'} <a href={register?'#masuk':'#daftar'}>{register?'Masuk':'Daftar sebagai pelanggan'}</a></p>
     {!merchant&&<a href="#daftar-mitra">Daftarkan toko laundry</a>}
     {!register&&<a href="#pulihkan-akun">Lupa kata sandi?</a>}
     {demo&&!register&&<details open={partner||undefined}><summary>Gunakan akun tersedia</summary><label>Nama akun<select value={username} onChange={e=>{setUsername(e.target.value);setPassword('JinjaDemo123!')}}><option value="">Pilih akun</option>{demoAccounts.map(u=><option key={u.id} value={u.username}>{u.username}</option>)}</select></label></details>}
   </form>
 </section>
}
