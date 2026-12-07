import {Receipt} from './Receipt';
import {Reservation,emptyReservation} from './Reservation';
import {AuthPage} from './AuthPage';
import {OrderGuide} from './LaundryArt';
import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WashingMachine,UserRound,X,LogOut} from 'lucide-react';
import {PublicPage,publicLinks} from './PublicPages';
import {PaymentAndReviews,FAQ,extraLinks} from './ExploreExtras';
import './explore-sections.css';
import Directory from './Directory';
import {ExploreNav,useExploreReveal} from './ExploreNav';
import Staff from './Staff';
import {CustomerOrders} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';
import './storefront.css';
import './atelier.css';

function App(){
 const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{
   const update=()=>setScrolled(window.scrollY>120);
   update(); window.addEventListener('scroll',update,{passive:true});
   return ()=>window.removeEventListener('scroll',update);
 },[]);
 const [demo,setDemo]=useState(false);
 const [route,setRoute]=useState(location.hash.slice(1)),[user,setUser]=useState<User|null>(null),[shops,setShops]=useState<Shop[]>([]),[err,setErr]=useState(''),[ready,setReady]=useState(false);
 const [reservation,setReservation]=useState(emptyReservation);
 const returnRoute=useRef('');
 function openLogin(partner=false){returnRoute.current=route;setInitialAccount(partner?'mitra1':'');location.hash='masuk'}
 const [initialAccount,setInitialAccount]=useState("pelanggan");
 const [draft,setDraft]=useState(emptyReservation);
 async function refresh(){try{const list=await api<Shop[]>('/api/shops');setShops(list);setErr('')}catch(e){setErr(errorText(e))}}
 useEffect(()=>{const change=()=>{setRoute(location.hash.slice(1))};window.addEventListener('hashchange',change);api<{user:User|null;demo:boolean}>('/api/me').then(d=>{setUser(d.user);setDemo(d.demo)}).catch(e=>setErr(errorText(e))).finally(()=>setReady(true));void refresh();return ()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{const focus=()=>void refresh();window.addEventListener('focus',focus);return ()=>window.removeEventListener('focus',focus)},[]);
 const explore=!route||[...publicLinks,...extraLinks,['cerita-jinja'],['toko-jinja'],['putar'],['artikel']].some(([path])=>path===route);
 useEffect(()=>{if(!ready)return;
   const section=explore && route ? document.getElementById(route==='artikel'?'putar':route) : null;
   if(section)section.scrollIntoView({block:'start'});
   else window.scrollTo({top:0,behavior:explore?'auto':'instant'});
 },[ready,explore,route]);
 useExploreReveal(explore,ready);
 const staff=user&&user.role!=='customer';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 return <>{explore && <aside className="resort-banner"><a href="#harga">Temukan layanan laundry dan bandingkan tarif mitra di Surabaya.</a></aside>}<header className={scrolled?"topbar is-scrolled":"topbar"}><div className="navinner"><a href="#" className="brand"><span className="resort-wordmark">JINJA<b>LAUNDRY</b></span></a><ExploreNav route={route} staff={staff?(user.role==='admin'?'admin':'mitra'):undefined}>{user?<button className="account" aria-label="Keluar dari akun" onClick={async()=>{try{await api('/api/logout','POST',{});setUser(null);setReservation(emptyReservation());setDraft(emptyReservation());location.hash='';await refresh()}catch(e){setErr(errorText(e))}}}><LogOut size={16}/>Keluar</button>:<button className="account" onClick={()=>openLogin()}><UserRound size={16}/>Masuk</button>}</ExploreNav></div></header>
 <main>{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready?<p>Memuat…</p>:['masuk','daftar','daftar-mitra'].includes(route)?<AuthPage demo={demo} key={route} register={route!=='masuk'} merchant={route==='daftar-mitra'} partner={initialAccount==='mitra1'} logged={u=>{
   setUser(u);setInitialAccount('');if(user&&user.id!==u.id)setDraft(emptyReservation());
   location.hash=u.role==='customer'?(returnRoute.current||'pesanan'):'ruang';returnRoute.current='';void refresh();
 }}/>:route==='ruang'&&staff?<Staff user={user} onChange={refresh}/>:route==='pesanan'&&!staff?<CustomerOrders shops={shops} user={user} login={()=>openLogin()}/>:route.startsWith('nota/')?user?<Receipt demoMode={demo} key={route} id={route.slice(5)} shops={shops}/>:<section className="receipt panel"><h1>Nota pesanan</h1><p>Masuk dengan akun pemesan untuk membuka pembayaran dan nota di perangkat ini.</p><button className="primary" onClick={()=>openLogin()}>Masuk untuk melihat nota</button></section>:route.startsWith('toko/')?shop?<Reservation demoMode={demo} key={shop.id} storefront shops={[shop]} user={user} draft={draft.store===shop.id?draft:{...emptyReservation(),store:shop.id}} update={setDraft} login={()=>openLogin()}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#">Kembali ke daftar</a></div>: <><Directory demo={demo} shops={shops} open={s=>{location.hash='toko/'+s.id}}><div id="layanan"><PublicPage demo={demo} route="layanan" shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div><div id="harga"><PublicPage demo={demo} route="harga" shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div><OrderGuide/><div id="reservasi"><Reservation demoMode={demo} shops={shops} user={user} login={()=>{returnRoute.current="reservasi";location.hash="masuk"}} draft={reservation} update={setReservation}/></div></Directory><div className="explore-sections">{publicLinks.slice(3).map(([path])=><div key={path} id={path}><PublicPage demo={demo} route={path} shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div>)}<PaymentAndReviews demo={demo}/><FAQ/></div></>}</main>
 <footer className="jinja-footer">
   <div><a href="#" className="footer-brand">JINJA LAUNDRY</a><p>Marketplace laundry Surabaya. Temukan mitra di sekitar rumah, bandingkan tarif, dan pantau cucianmu.</p></div>
   <nav aria-label="Menu footer"><strong>Jelajahi</strong><a href="#toko-jinja">Temukan toko</a><a href="#harga">Layanan dan harga</a><a href="#kemitraan">Kemitraan</a><a href="#putar">Di meja perawatan</a></nav>
   <nav aria-label="Bantuan pelanggan"><strong>Bantuan pelanggan</strong><a href="#lacak">Lacak cucian</a><a href="#faq">Pertanyaan umum</a><a href="#ketentuan">Ketentuan pemesanan</a></nav>
   <small>© {new Date().getFullYear()} JINJA LAUNDRY · Surabaya</small>
 </footer>
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
