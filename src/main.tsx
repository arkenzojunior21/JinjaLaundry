import {OrderGuide} from './LaundryArt';
import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WashingMachine,UserRound,X,LogOut} from 'lucide-react';
import {PublicPage,publicLinks} from './PublicPages';
import {PaymentAndReviews,extraLinks} from './ExploreExtras';
import './explore-sections.css';
import Directory from './Directory';
import {ExploreNav,useExploreReveal,LaundryArticles} from './ExploreNav';
import Staff from './Staff';
import {Detail,CustomerOrders,type Draft} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';
import './storefront.css';

function Login({close,logged,initial}:{initial:string;close:()=>void;logged:(u:User)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[account,setAccount]=useState(initial),[password,setPassword]=useState('JinjaDemo123!'),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{dialog.current?.showModal()},[]);
 return <dialog ref={dialog} onCancel={close} className="login"><button aria-label="Tutup" className="close" onClick={close}><X size={19}/></button><WashingMachine size={34}/><h2>Masuk ke Jinja</h2><p>Pilih akun untuk mencoba demo lokal.</p><form onSubmit={async e=>{e.preventDefault();setBusy(true);try{const data=await api<{user:User}>('/api/login','POST',{username:account,password});logged(data.user)}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}><label>Akun demo<select value={account} onChange={e=>setAccount(e.target.value)}>{[['pelanggan','Pelanggan · Ayu'],['pelanggan2','Pelanggan 2'],...['Bening Laundry','Lipat Rapi','Busa Ceria','Kilo Ceria','Ruang Cuci','Mekar Laundry','Linen Pagi','Segar Setrika'].map((s,i)=>['mitra'+(i+1),'Mitra · '+s]),['admin','Super Admin']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>Kata sandi demo<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{err&&<p role="alert">{err}</p>}<button className="primary" disabled={busy}>Masuk</button></form></dialog>
}
function App(){
 const [route,setRoute]=useState(location.hash.slice(1)),[user,setUser]=useState<User|null>(null),[shops,setShops]=useState<Shop[]>([]),[login,setLogin]=useState(false),[err,setErr]=useState(''),[ready,setReady]=useState(false);
 const [initialAccount,setInitialAccount]=useState("pelanggan");
 const [draft,setDraft]=useState<Draft>({shopId:'',quantities:{}});
 async function refresh(){try{const list=await api<Shop[]>('/api/shops');setShops(list);setErr('')}catch(e){setErr(errorText(e))}}
 useEffect(()=>{const change=()=>{setRoute(location.hash.slice(1))};window.addEventListener('hashchange',change);api<{user:User|null}>('/api/me').then(d=>setUser(d.user)).catch(e=>setErr(errorText(e))).finally(()=>setReady(true));void refresh();return ()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{const focus=()=>void refresh();window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus)},[]);
 const explore=!route||[...publicLinks,...extraLinks,['toko-jinja'],['artikel']].some(([path])=>path===route);
 useEffect(()=>{if(!ready)return;
   const section=explore && route ? document.getElementById(route) : null;
   if(section)section.scrollIntoView({block:'start'});
   else window.scrollTo({top:0,behavior:explore?'auto':'instant'});
 },[ready,explore,route]);
 useExploreReveal(explore,ready,shops.length);
 const staff=user&&user.role!=='customer';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 return <><header className="topbar"><div className="navinner"><a href="#" className="brand"><span><WashingMachine size={24}/></span>JINJA <b>LAUNDRY</b></a><ExploreNav route={route} staff={staff?(user.role==='admin'?'admin':'mitra'):undefined}>{user?<button className="account" aria-label="Keluar dari akun" onClick={async()=>{try{await api('/api/logout','POST',{});setUser(null);setDraft({shopId:'',quantities:{}});location.hash='';await refresh()}catch(e){setErr(errorText(e))}}}><LogOut size={16}/>Keluar</button>:<button className="account" onClick={()=>setLogin(true)}><UserRound size={16}/>Masuk</button>}</ExploreNav></div></header>
 <main>{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready?<p>Memuat…</p>:route==='ruang'&&staff?<Staff user={user} onChange={refresh}/>:route==='pesanan'&&!staff?<CustomerOrders user={user} login={()=>setLogin(true)}/>:route.startsWith('toko/')?shop?<Detail key={shop.id} shop={shop} user={user} draft={draft} setDraft={setDraft} login={()=>setLogin(true)} placed={()=>{location.hash='pesanan'}}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#">Kembali ke daftar</a></div>: <><Directory shops={shops} open={s=>{location.hash='toko/'+s.id}}><div id="layanan"><PublicPage route="layanan" shops={shops} user={user} login={()=>setLogin(true)} partnerLogin={()=>{setInitialAccount('mitra1');setLogin(true)}}/></div><div id="harga"><PublicPage route="harga" shops={shops} user={user} login={()=>setLogin(true)} partnerLogin={()=>{setInitialAccount('mitra1');setLogin(true)}}/></div><OrderGuide/><div id="reservasi"><PublicPage route="reservasi" shops={shops} user={user} login={()=>setLogin(true)} partnerLogin={()=>{setInitialAccount('mitra1');setLogin(true)}}/></div></Directory><div className="explore-sections">{publicLinks.slice(3).map(([path])=><div key={path} id={path}><PublicPage route={path} shops={shops} user={user} login={()=>setLogin(true)} partnerLogin={()=>{setInitialAccount('mitra1');setLogin(true)}}/></div>)}<PaymentAndReviews/><LaundryArticles/></div></>}</main>
 <footer><strong>JINJA LAUNDRY</strong><nav aria-label="Panduan Jinja">{[...extraLinks,...publicLinks].map(([path,label])=><a key={path} href={'#'+path}>{label}</a>)}</nav><a href="#">Kembali ke beranda</a></footer>
 {login&&<Login initial={initialAccount} close={()=>{setLogin(false);setInitialAccount("pelanggan")}} logged={u=>{setUser(u);setInitialAccount("pelanggan");setLogin(false);if(user&&user.id!==u.id)setDraft({shopId:"",quantities:{}});void refresh();if(u.role!=='customer')location.hash='ruang'}}/>}</>
}
createRoot(document.getElementById('root')!).render(<App/>);
