import {OrderBell} from './OrderBell';
import {AccountSettings} from './AccountSettings';
import {Receipt} from './Receipt';
import {Reservation,emptyReservation} from './Reservation';
import {AuthPage,ChangePassword} from './AuthPage';
import {OrderGuide} from './LaundryArt';
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {WashingMachine,UserRound,X,LogOut} from 'lucide-react';
import {PublicPage,publicLinks} from './PublicPages';
import {PaymentAndReviews,FAQ,extraLinks} from './ExploreExtras';
import './explore-sections.css';
import Directory from './Directory';
import {ExploreNav,useExploreReveal} from './ExploreNav';
const Staff=lazy(()=>import('./Staff'));
import {CustomerOrders} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';
import './storefront.css';
import './atelier.css';
import './laundry-front.css';
import './mobile.css';

function App(){
 const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{
   const header=document.querySelector<HTMLElement>('header.topbar');
   if(!header)return;
   const measure=()=>document.documentElement.style.setProperty('--nav-height',header.offsetHeight+'px');
   measure();
   const observer=new ResizeObserver(measure);
   observer.observe(header);
   return ()=>observer.disconnect();
 },[]);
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
 useEffect(()=>{const change=()=>{setRoute(location.hash.slice(1))};window.addEventListener('hashchange',change);Promise.all([refresh(),api<{user:User|null;demo:boolean}>('/api/me').then(d=>{setUser(d.user);setDemo(d.demo);
   try{
     const cached=JSON.parse(sessionStorage.getItem('jinja-reservasi')||'null');
     if(cached && cached.owner===(d.user?.id??null)){
       for(const [value,set] of [[cached.main,setReservation],[cached.store,setDraft]] as const){
         if(value&&typeof value.requestId==='string'&&typeof value.amounts==='object'&&[1,2,3].includes(value.step))set({...emptyReservation(),...value});
       }
       returnRoute.current=typeof cached.returnRoute==='string'?cached.returnRoute:'';
     }
   }catch{/* Penyimpanan tab dapat dinonaktifkan. */}})]).catch(e=>setErr(errorText(e))).finally(()=>setReady(true));return ()=>window.removeEventListener('hashchange',change)},[]);
 useEffect(()=>{
   if(!ready)return;
   let active=true;
   const check=async()=>{
     try{
       const current=await api<{user:User|null}>('/api/me');
       if(!active)return;
       if(current.user?.id!==user?.id){location.reload();return}
       await refresh();
     }catch(e){if(active)setErr(errorText(e))}
   };
   window.addEventListener('focus',check);
   window.addEventListener('jinja-session-expired',check);
   return ()=>{active=false;window.removeEventListener('focus',check);window.removeEventListener('jinja-session-expired',check)};
 },[ready,user?.id]);
 useEffect(()=>{
   if(ready)try{sessionStorage.setItem('jinja-reservasi',JSON.stringify({owner:user?.id??null,main:reservation,store:draft,returnRoute:returnRoute.current}))}catch{/* Form tetap berfungsi tanpa penyimpanan. */}
 },[ready,user?.id,reservation,draft,route]);
 const explore=!route||[...publicLinks,...extraLinks,['cerita-jinja'],['toko-jinja'],['putar']].some(([path])=>path===route);
 useEffect(()=>{if(!ready)return;
   const section=explore && route ? document.getElementById(route) : null;
   if(section)section.scrollIntoView({block:'start',behavior:'auto'});
   else window.scrollTo({top:0,behavior:explore?'auto':'instant'});
 },[ready,explore,route]);
 useExploreReveal(explore,ready);
 const staff=user&&user.role!=='customer';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 return <><header className={scrolled?"topbar is-scrolled":"topbar"}><div className="navinner"><a href="#" className="brand"><span className="resort-wordmark">JINJA<b>LAUNDRY</b></span></a><ExploreNav route={route} trackSections={explore && ready} staff={staff?(user.role==='admin'?'admin':'mitra'):undefined}>{user && user.role!=='admin' && <OrderBell key={user.id} user={user}/>}{user?<button className="account nav-action" aria-label="Keluar dari akun" onClick={async()=>{try{await api('/api/logout','POST',{});setUser(null);setReservation(emptyReservation());setDraft(emptyReservation());location.hash='';await refresh()}catch(e){setErr(errorText(e))}}}><LogOut aria-hidden="true"/><span>Keluar</span></button>:<button className="account nav-action" aria-label="Masuk" aria-current={route==='masuk'?'page':undefined} onClick={()=>openLogin()}><UserRound aria-hidden="true"/><span>Masuk</span></button>}</ExploreNav></div></header>
 <main>{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready?<p>Memuat…</p>:route==='privasi'?<section className="panel"><h1>Privasi pelanggan</h1><p>Nama dan akun digunakan untuk mengelola pesanan. Toko yang menangani pesanan menerima kontak, alamat jemput, dan titik peta yang Anda pilih. Admin mengakses data untuk pengawasan transaksi dan penyelesaian laporan.</p><p>Pengaturan akun menyediakan koreksi nama, pengelolaan alamat, dan pencabutan sesi. Perubahan profil tidak mengubah dokumen transaksi sebelumnya. Siapa pun yang memperoleh tautan nota publik dapat membuka ringkasan transaksi sampai tautan dicabut atau kedaluwarsa.</p><a href="#pengaturan">Pengaturan akun</a></section>:route==='pengaturan'&&user?<AccountSettings key={user.id} user={user} onChange={setUser}/>:(route==='pulihkan-akun'||route==='kata-sandi')?<ChangePassword signedIn={!!user} onLogin={()=>openLogin()} key={route} recovery={route==='pulihkan-akun'} onChanged={()=>{setUser(null);setDraft(emptyReservation());setReservation(emptyReservation());returnRoute.current='';location.hash='masuk';void refresh()}}/>:['masuk','daftar','daftar-mitra'].includes(route)?<AuthPage demo={demo} key={route} register={route!=='masuk'} merchant={route==='daftar-mitra'} partner={initialAccount==='mitra1'} logged={u=>{
   setUser(u);setInitialAccount('');if(user&&user.id!==u.id)setDraft(emptyReservation());
   if(u.role==='customer'){
     const resume=returnRoute.current==='reservasi'?setReservation:returnRoute.current.startsWith('toko/')?setDraft:null;
     resume?.(saved=>saved.step===2 && !saved.contact?{...saved,contact:u.name}:saved);
   }
   location.hash=returnRoute.current==='kata-sandi'?'kata-sandi':u.role==='customer'?(returnRoute.current||'pesanan'):'ruang';returnRoute.current='';void refresh();
 }}/>:route==='ruang'&&staff?<Suspense fallback={<p role="status">Memuat ruang kerja…</p>}><Staff user={user} onChange={refresh}/></Suspense>:route==='pesanan'&&!staff?<CustomerOrders shops={shops} user={user} login={()=>openLogin()}/>:route.startsWith('nota/')?user?<Receipt demoMode={demo} key={route} id={route.slice(5)} shops={shops}/>:<section className="receipt panel"><h1>Nota pesanan</h1><p>Masuk dengan akun pemesan untuk membuka pembayaran dan nota di perangkat ini.</p><button className="primary" onClick={()=>openLogin()}>Masuk untuk melihat nota</button></section>:route.startsWith('toko/')?shop?<Reservation demoMode={demo} key={shop.id} storefront shops={[shop]} user={user} draft={draft.store===shop.id?draft:{...emptyReservation(),store:shop.id}} update={setDraft} login={()=>openLogin()}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#">Kembali ke daftar</a></div>: <><Directory demo={demo} shops={shops} open={s=>{location.hash='toko/'+s.id}}><div id="layanan"><PublicPage demo={demo} route="layanan" shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div><div id="harga"><PublicPage demo={demo} route="harga" shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div><OrderGuide/><div id="reservasi"><Reservation demoMode={demo} shops={shops} user={user} login={()=>{returnRoute.current="reservasi";location.hash="masuk"}} draft={reservation} update={setReservation}/></div></Directory><div className="explore-sections">{publicLinks.slice(3).map(([path])=><div key={path} id={path}><PublicPage demo={demo} route={path} shops={shops} user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div>)}<PaymentAndReviews/><FAQ/></div></>}</main>
 <footer className="jinja-footer">
   <div><a href="#" className="footer-brand">JINJA LAUNDRY</a><p>Marketplace laundry Surabaya. Temukan mitra di sekitar rumah, bandingkan tarif, dan pantau cucianmu.</p></div>
   <nav aria-label="Menu footer"><strong>Jelajahi</strong><a href="#toko-jinja">Temukan toko</a><a href="#harga">Layanan dan harga</a><a href="#kemitraan">Kemitraan</a><a href="#putar">Manfaat kemitraan</a></nav>
   <nav aria-label="Bantuan pelanggan"><strong>Bantuan pelanggan</strong><a href="#privasi">Privasi pelanggan</a>{user&&<a href="#pengaturan">Pengaturan akun</a>}{user&&<a href="#kata-sandi">Ganti kata sandi</a>}<a href="#lacak">Lacak cucian</a><a href="#faq">Pertanyaan umum</a><a href="#ketentuan">Ketentuan pemesanan</a></nav>
   <small>© {new Date().getFullYear()} JINJA LAUNDRY · Surabaya</small>
 </footer>
 </>
}
createRoot(document.getElementById('root')!).render(<App/>);
