import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WashingMachine,UserRound,X,LogOut,ShoppingBag,Compass} from 'lucide-react';
import Directory from './Directory';
import Staff from './Staff';
import {Detail,CustomerOrders,type Draft} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';

function Login({close,logged}:{close:()=>void;logged:(u:User)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[account,setAccount]=useState('pelanggan'),[password,setPassword]=useState('JinjaDemo123!'),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{dialog.current?.showModal()},[]);
 return <dialog ref={dialog} onCancel={close} className="login"><button aria-label="Tutup" className="close" onClick={close}><X size={19}/></button><WashingMachine size={34}/><h2>Masuk ke Jinja</h2><p>Pilih akun untuk mencoba demo lokal.</p><form onSubmit={async e=>{e.preventDefault();setBusy(true);try{const data=await api<{user:User}>('/api/login','POST',{username:account,password});logged(data.user)}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}><label>Akun demo<select value={account} onChange={e=>setAccount(e.target.value)}>{[['pelanggan','Pelanggan · Ayu'],['pelanggan2','Pelanggan 2'],...['Bening Laundry','Lipat Rapi','Busa Ceria','Kilo Ceria','Ruang Cuci','Mekar Laundry','Linen Pagi','Segar Setrika'].map((s,i)=>['mitra'+(i+1),'Mitra · '+s]),['admin','Super Admin']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>Kata sandi demo<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{err&&<p role="alert">{err}</p>}<button className="primary" disabled={busy}>Masuk</button></form></dialog>
}
function App(){
 const [route,setRoute]=useState(location.hash.slice(1)),[user,setUser]=useState<User|null>(null),[shops,setShops]=useState<Shop[]>([]),[login,setLogin]=useState(false),[err,setErr]=useState(''),[ready,setReady]=useState(false);
 const [draft,setDraft]=useState<Draft>({shopId:'',quantities:{}});
 async function refresh(){try{const list=await api<Shop[]>('/api/shops');setShops(list);setErr('')}catch(e){setErr(errorText(e))}}
 useEffect(()=>{const change=()=>{setRoute(location.hash.slice(1));window.scrollTo(0,0)};window.addEventListener('hashchange',change);api<{user:User|null}>('/api/me').then(d=>setUser(d.user)).catch(e=>setErr(errorText(e))).finally(()=>setReady(true));void refresh();return ()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{const focus=()=>void refresh();window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus)},[]);
 const staff=user&&user.role!=='customer';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 return <><header className="topbar"><div className="navinner"><a href="#" className="brand"><span><WashingMachine size={24}/></span>JINJA <b>LAUNDRY</b></a><nav>{staff?<a href="#ruang" aria-current={route==='ruang'?'page':undefined}>Ruang {user.role==='admin'?'admin':'mitra'}</a>:null}<a href="#" aria-current={!route?'page':undefined}><Compass size={16}/>Jelajahi</a>{!staff&&<a href="#pesanan" aria-current={route==='pesanan'?'page':undefined}><ShoppingBag size={16}/>Pesanan saya</a>}</nav>{user?<button className="account" aria-label="Keluar dari akun" onClick={async()=>{try{await api('/api/logout','POST',{});setUser(null);setDraft({shopId:'',quantities:{}});location.hash='';await refresh()}catch(e){setErr(errorText(e))}}}><LogOut size={16}/>Keluar</button>:<button className="account" onClick={()=>setLogin(true)}><UserRound size={16}/>Masuk</button>}</div></header>
 <main>{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready?<p>Memuat…</p>:route==='ruang'&&staff?<Staff user={user} onChange={refresh}/>:route==='pesanan'&&!staff?<CustomerOrders user={user} login={()=>setLogin(true)}/>:route.startsWith('toko/')?shop?<Detail key={shop.id} shop={shop} user={user} draft={draft} setDraft={setDraft} login={()=>setLogin(true)} placed={()=>{location.hash='pesanan'}}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#">Kembali ke daftar</a></div>:<Directory shops={shops} open={s=>{location.hash='toko/'+s.id}}/>}</main>
 <footer><strong>JINJA LAUNDRY</strong><span>Marketplace laundry · Surabaya</span></footer>
 {login&&<Login close={()=>setLogin(false)} logged={u=>{setUser(u);setLogin(false);void refresh();if(u.role!=='customer')location.hash='ruang'}}/>}</>
}
createRoot(document.getElementById('root')!).render(<App/>);
