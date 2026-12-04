import {Receipt} from './Receipt';
import {Reservation,emptyReservation} from './Reservation';
import {AuthPage} from './AuthPage';
import {HubHome,HubFooter} from './HubHome';
import {OrderGuide} from './LaundryArt';
import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WashingMachine,UserRound,X,LogOut} from 'lucide-react';
import {PublicPage} from './PublicPages';
import {PaymentAndReviews,FAQ} from './ExploreExtras';
import './explore-sections.css';
import Directory from './Directory';
import {ExploreNav} from './ExploreNav';
import Staff from './Staff';
import {CustomerOrders} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';
import './storefront.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import './linen.css';
import './atelier.css';
import './hub.css';

function App(){
 const [demo,setDemo]=useState(false);
 const [route,setRoute]=useState(location.hash.slice(1)),[user,setUser]=useState<User|null>(null),[shops,setShops]=useState<Shop[]>([]),[err,setErr]=useState(''),[ready,setReady]=useState(false);
 const [reservation,setReservation]=useState(emptyReservation);
 const [sessionError,setSessionError]=useState('');
 const returnRoute=useRef('');
 function openLogin(partner=false){returnRoute.current=route;setInitialAccount(partner?'mitra1':'');location.hash='masuk'}
 const [initialAccount,setInitialAccount]=useState("pelanggan");
 const [draft,setDraft]=useState(emptyReservation);
 async function refresh(){try{const list=await api<Shop[]>('/api/shops');setShops(list);setErr('')}catch(e){setErr(errorText(e))}}
 async function loadSession(){
   try{
     const session=await api<{user:User|null;demo:boolean}>('/api/me');
     setUser(session.user);setDemo(session.demo);setSessionError('');
   }catch(error){setSessionError(errorText(error))}
 }
 useEffect(()=>{
   const change=()=>setRoute(location.hash.slice(1));
   window.addEventListener('hashchange',change);
   void Promise.all([loadSession(),refresh()]).finally(()=>setReady(true));
   return ()=>window.removeEventListener('hashchange',change);
 },[]);
 useEffect(()=>{const focus=()=>void refresh();window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus)},[]);
 useEffect(()=>{if(ready)window.scrollTo({top:0,behavior:'instant'})},[ready,route]);
 const staff=user&&user.role!=='customer';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 const publicProps={demo,shops,user,login:()=>openLogin(),partnerLogin:()=>openLogin(true)};
 function publicScreen(){
   switch(route){
     case 'toko-jinja':return <Directory demo={demo} shops={shops} open={s=>{location.hash='toko/'+s.id}}/>;
     case 'harga':case 'layanan':return <section className="rates-page">
       <PublicPage {...publicProps} route={route}/>
       <a className="related-route" href={route==='harga'?'#layanan':'#harga'}>{route==='harga'?'Lihat jenis cucian':'Bandingkan tarif toko'} →</a>
     </section>;
     case 'reservasi':return <Reservation demoMode={demo} shops={shops} user={user} draft={reservation} update={setReservation} login={()=>{returnRoute.current='reservasi';location.hash='masuk'}}/>;
     case 'putar':case 'artikel':case 'kemitraan':return <div id="kemitraan"><PublicPage {...publicProps} route="kemitraan"/></div>;
     case 'lacak':case 'ketentuan':return <div className="hub-document"><PublicPage {...publicProps} route={route}/></div>;
     case 'pembayaran':case 'ulasan':return <div className="hub-document"><PaymentAndReviews demo={demo}/></div>;
     case 'faq':return <div className="hub-document"><OrderGuide/><FAQ/><nav className="hub-help"><a href="#pembayaran">Pembayaran</a><a href="#ketentuan">Ketentuan pemesanan</a></nav></div>;
     case 'ruang':return <section className="route-message"><h1>Ruang kerja</h1>{user?<a href="#pesanan">Buka pesanan saya</a>:<button onClick={()=>openLogin()}>Masuk ke ruang kerja</button>}</section>;
     case 'pesanan':return <section className="route-message"><h1>Pesanan toko</h1><a href="#ruang">Buka ruang kerja</a></section>;
     case '':case 'keunggulan':return <HubHome shops={shops}/>;
     default:return <section className="route-message"><h1>Halaman tidak ditemukan</h1><a href="#">Kembali ke beranda</a></section>;
   }
 }
 return <><header className="topbar"><div className="navinner"><a href="#" className="brand"><WashingMachine className="hub-brand-icon" aria-hidden="true"/><span className="hub-brand-name">JinjaLaundry</span></a><ExploreNav route={route} staff={staff?(user.role==='admin'?'admin':'mitra'):undefined}>{user?<button className="account" aria-label="Keluar dari akun" onClick={async()=>{try{await api('/api/logout','POST',{});setUser(null);setReservation(emptyReservation());setDraft(emptyReservation());location.hash='';await refresh()}catch(e){setErr(errorText(e))}}}><LogOut size={16}/>Keluar</button>:<button className="account" onClick={()=>openLogin()}><UserRound size={16}/>Masuk</button>}</ExploreNav></div></header>
 <main>{sessionError&&<div role="alert" className="notice">{sessionError} <button onClick={loadSession}>Muat ulang akun</button></div>}{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready?<p>Memuat…</p>:['masuk','daftar','daftar-mitra'].includes(route)?<AuthPage demo={demo} key={route} register={route!=='masuk'} merchant={route==='daftar-mitra'} partner={initialAccount==='mitra1'} logged={u=>{
   setUser(u);setInitialAccount('');if(user&&user.id!==u.id)setDraft(emptyReservation());
   location.hash=u.role==='customer'?(['masuk','daftar','daftar-mitra','ruang'].includes(returnRoute.current)?'pesanan':returnRoute.current||'pesanan'):'ruang';returnRoute.current='';void refresh();
 }}/>:route==='ruang'&&staff?<Staff user={user} onChange={refresh}/>:route==='pesanan'&&!staff?<CustomerOrders shops={shops} user={user} login={()=>openLogin()}/>:route.startsWith('nota/')?user?<Receipt demoMode={demo} key={route} id={route.slice(5)} shops={shops}/>:<section className="receipt panel"><h1>Nota pesanan</h1><p>Masuk dengan akun pemesan untuk membuka pembayaran dan nota di perangkat ini.</p><button className="primary" onClick={()=>openLogin()}>Masuk untuk melihat nota</button></section>:route.startsWith('toko/')?shop?<Reservation demoMode={demo} key={shop.id} storefront shops={[shop]} user={user} draft={draft.store===shop.id?draft:{...emptyReservation(),store:shop.id}} update={setDraft} login={()=>openLogin()}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#toko-jinja">Kembali ke daftar</a></div>: publicScreen()}</main>
 <HubFooter/>
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
