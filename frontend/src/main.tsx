// Pintu masuk React. Mulai dari App, telusuri route, lalu cari komponen yang dirender untuk alamat tersebut.
import {initialPosition,rememberPosition,restorePosition} from './scrollPosition';
import {OrderBell} from './OrderBell';
import {initAppearance} from './Appearance';
import {AccountSettings} from './AccountSettings';
import {Receipt} from './Receipt';
import {Reservation,emptyReservation,repeatReservation} from './Reservation';
import {AuthPage,ChangePassword} from './AuthPage';
import {OrderGuide} from './LaundryArt';
import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {motionPaused,observeMotion} from './motion';
import {createRoot} from 'react-dom/client';
import {WashingMachine,Store,UserRound,X} from 'lucide-react';
import {PublicPage,publicLinks} from './PublicPages';
import {PaymentAndReviews,FAQ,extraLinks} from './ExploreExtras';
import './explore-sections.css';
import Directory from './Directory';
import {ExploreNav,useExploreReveal} from './ExploreNav';
// lazy menunda pengunduhan kode ruang kerja sampai komponen staf diperlukan.
const CourierDesk=lazy(()=>import('./Couriers').then(m=>({default:m.CourierDesk})));
const Staff=lazy(()=>import('./Staff'));
import {CustomerOrders} from './Customer';
import {api,errorText,type User,type Shop} from './api';
import './theme.css';
import './storefront.css';
import './atelier.css';
import './laundry-front.css';
import './mobile.css';
import './interactions.css';

const sharedRoutes=['privasi','profil','pengaturan','kata-sandi'];
// Daftar rute ini mengarahkan tamu ke login. Backend tetap memeriksa izin untuk setiap permintaan.
function needsLogin(path:string){
 return sharedRoutes.includes(path)||['ruang','pesanan','toko-saya','akun-login'].includes(path)||/^(pesanan|nota)\//.test(path);
}

function App(){
 const [scrolled,setScrolled]=useState(false);
 // Ukur tinggi navbar yang sebenarnya supaya judul bagian tidak tertutup setelah berpindah.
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
 const [passwordChanged,setPasswordChanged]=useState(false);
 // Hash adalah bagian URL setelah tanda pagar. Mengubahnya bisa mengganti halaman tanpa memuat ulang situs.
 const [route,setRoute]=useState(location.hash.slice(1)),[user,setUser]=useState<User|null>(null),[shops,setShops]=useState<Shop[]>([]),[err,setErr]=useState(''),[ready,setReady]=useState(false);
 const [reservation,setReservation]=useState(emptyReservation);
 // Ref menyimpan tujuan sebelum login tanpa memicu render setiap kali nilainya berubah.
 const returnRoute=useRef('');
 const [initialScroll]=useState(initialPosition);
 const reloadPosition=useRef(initialScroll);
 useEffect(()=>{
   if(!ready)return;
   window.addEventListener('pagehide',rememberPosition);
   return ()=>window.removeEventListener('pagehide',rememberPosition);
 },[ready]);
 useEffect(()=>{if(route==='harga'||route==='layanan')location.replace('#reservasi')},[route]);
 // Tunggu sesi selesai diperiksa agar pengguna yang sudah masuk tidak diarahkan ke login saat refresh.
 const redirect=ready&&!user&&needsLogin(route);
 useEffect(()=>{
   if(!redirect||location.hash.slice(1)!==route)return;
   returnRoute.current=route;
   setInitialAccount('');
   location.replace('#masuk');
 },[redirect,route]);
 function openLogin(partner=false,target=route){
   if(['masuk','daftar','daftar-mitra'].includes(target)){location.hash='masuk';return}
   returnRoute.current=target.startsWith('pulihkan-akun')?'':target;setInitialAccount(partner?'mitra1':'');location.hash='masuk'}
 const [initialAccount,setInitialAccount]=useState("pelanggan");
 // Draft hidup di komponen induk agar isian formulir tetap tersedia saat tampilan berganti.
 const [draft,setDraft]=useState(emptyReservation);
 async function refresh(){try{const list=await api<Shop[]>('/api/shops');setShops(list);setErr('')}catch(e){setErr(errorText(e))}}
 // Dengarkan hashchange agar tombol maju dan kembali browser juga memperbarui layar.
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
       // Server menentukan akun aktif berdasarkan cookie. Jangan menyimpulkan peran pengguna dari URL.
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
 const lastDestination=useRef<{route:string;explore:boolean}|null>(null);
 useLayoutEffect(()=>{if(!ready)return;
   // Dahulukan posisi terakhir saat muat ulang sebelum mencoba menggulir ke bagian yang ditunjuk hash.
   const saved=reloadPosition.current;
   reloadPosition.current=undefined;
   if(redirect)return;
   const previous=lastDestination.current;
   const navigating=previous!==null&&previous.route!==route;
   const withinHome=explore&&previous?.explore;
   lastDestination.current={route,explore};
   if(saved)return restorePosition(saved);
   const section=explore && route ? document.getElementById(route) : null;
   const behavior=withinHome&&!motionPaused()?'auto':'instant';
   if(section)section.scrollIntoView({block:'start',behavior});
   else window.scrollTo({top:0,behavior});
   if(!navigating||withinHome||motionPaused())return;
   const animation=document.querySelector('#root > main')?.animate?.([
     {translate:'clamp(-48px, -5vw, -24px) 0'},
     {translate:'0 0'}
   ],{id:'jinja-page-entry',duration:580,easing:'cubic-bezier(.22,.72,.24,1)'});
   if(!animation)return;
   const unsubscribe=observeMotion(()=>{if(motionPaused())animation.cancel()});
   return ()=>{unsubscribe();animation.cancel()};
 },[ready,explore,route,redirect]);
 useExploreReveal(explore,ready);
 // Pelanggan dan staf memakai navbar yang sama, tetapi pintasan ke ruang kerjanya berbeda.
 if(user?.role==='courier')return <Suspense fallback={<p>Memuat tugas…</p>}><CourierDesk name={user.name}/></Suspense>;
 const staff=user&&user.role!=='customer';
 const partner=user?.role==='partner';
 const shopPage=partner&&(route==='toko-saya'||route==='profil');
 const loginAccountPage=partner&&route==='akun-login';
 const shop=route.startsWith('toko/')?shops.find(s=>s.id===route.slice(5)&&s.active):undefined;
 return <><header className={scrolled?"topbar is-scrolled":"topbar"}><div className="navinner"><a href="#" className="brand" aria-label="Beranda JINJA"><img className="jinja-logo" src="/images/jinja-logo.png" alt="JINJA Laundry"/></a><ExploreNav onLogout={user?async()=>{try{await api('/api/logout','POST',{});returnRoute.current='';setUser(null);setReservation(emptyReservation());setDraft(emptyReservation());location.hash='';await refresh()}catch(e){setErr(errorText(e))}}:undefined} route={route} trackSections={explore && ready} staff={staff?(user.role==='admin'?'admin':'mitra'):undefined}>{user&&<a className="nav-action" href={partner?'#toko-saya':'#profil'} aria-label={partner?'Toko saya':'Profil'} aria-current={(partner?shopPage:route==='profil')?'page':undefined}>{partner?<Store aria-hidden="true"/>:<UserRound aria-hidden="true"/>}<span>{partner?'Toko saya':'Profil'}</span></a>}{user && user.role!=='admin' && <OrderBell key={user.id} user={user}/>}{user?null:<button className="account nav-action" aria-label="Masuk" aria-current={route==='masuk'?'page':undefined} onClick={()=>openLogin()}><UserRound aria-hidden="true"/><span>Masuk</span></button>}</ExploreNav></div></header>
 <main>{passwordChanged&&route==='masuk'&&<p role="status" className="notice">Kata sandi berhasil diubah. Masuk dengan kata sandi baru.</p>}{err&&<div role="alert" className="notice">{err} <button onClick={refresh}>Coba lagi</button></div>}{!ready||redirect?<p>Memuat…</p>:route==='privasi'?<section className="panel"><h1>Privasi pelanggan</h1><p>Nama dan akun digunakan untuk mengelola pesanan. Toko yang menangani pesanan menerima kontak, alamat jemput, dan titik peta yang Anda pilih. Admin mengakses data untuk pengawasan transaksi dan penyelesaian laporan.</p><p>Bukti foto laporan dapat dilihat oleh pelanggan terkait, mitra toko dan admin bantuan selama 30 hari. Foto asli dapat menyertakan metadata. Statistik awal pemesanan memakai pengenal samaran yang disimpan selama 30 hari. Saat bertugas, kurir dapat membagikan lokasi sekali atau mengaktifkan pembaruan setiap 30 detik selama maksimal 15 menit. Pelanggan terkait dan toko dapat melihat titik terakhir. Kurir dapat menghentikan pelacakan kapan saja.</p><p>Pengaturan akun menyediakan perubahan biodata dan pengelolaan alamat. Perubahan profil tidak mengubah dokumen transaksi sebelumnya. Siapa pun yang memperoleh tautan nota publik dapat membuka ringkasan transaksi sampai tautan dicabut atau kedaluwarsa.</p><a href="#pengaturan">Pengaturan akun</a></section>:(route==='pengaturan'||(route==='profil'&&!partner)||loginAccountPage)&&user?<AccountSettings page={route==='pengaturan'?'settings':'profile'} key={user.id} user={user} onChange={setUser}/>:(route==='pulihkan-akun'||route.startsWith('pulihkan-akun/')||route==='kata-sandi')?<ChangePassword signedIn={!!user} onLogin={()=>openLogin()} key={route} recovery={route.startsWith('pulihkan-akun')} token={route.split('/')[1]} onChanged={()=>{setPasswordChanged(true);setUser(null);setDraft(emptyReservation());setReservation(emptyReservation());returnRoute.current='';location.hash='masuk';void refresh()}}/>:['masuk','daftar','daftar-mitra'].includes(route)?<AuthPage demo={demo} key={route} register={route!=='masuk'} merchant={route==='daftar-mitra'} partner={initialAccount==='mitra1'} logged={u=>{
   setPasswordChanged(false);setUser(u);setInitialAccount('');if(user&&user.id!==u.id)setDraft(emptyReservation());
   if(u.role==='customer'){
     const resume=returnRoute.current==='reservasi'?setReservation:returnRoute.current.startsWith('toko/')?setDraft:null;
     resume?.(saved=>saved.step===2 && !saved.contact?{...saved,contact:u.name}:saved);
   }
   // Sesudah login, dahulukan tujuan yang tersimpan dan gunakan halaman sesuai peran jika tidak ada tujuan.
   const target=returnRoute.current;
   const partnerTarget=u.role==='partner'&&['toko-saya','akun-login'].includes(target);
   const destination=partnerTarget||sharedRoutes.includes(target)?target:
     u.role==='customer'?(target && !['ruang','toko-saya','akun-login'].includes(target)?target:'pesanan'):'ruang';
   location.hash=destination;
   returnRoute.current='';void refresh();
 }}/>:(route==='ruang'||shopPage)&&staff?<Suspense fallback={<p role="status">Memuat ruang kerja…</p>}><Staff user={user} onChange={refresh} shopPage={shopPage}/></Suspense>:(route==='pesanan'||route.startsWith('pesanan/'))&&!staff?<CustomerOrders repeat={(s,o)=>{setDraft(repeatReservation(s,o));location.hash='toko/'+s.id}} key={route} shops={shops} user={user} orderId={route.startsWith('pesanan/')?decodeURIComponent(route.slice(8)):undefined} login={()=>openLogin()}/>:route.startsWith('nota/')&&user?<Receipt demoMode={demo} key={route} id={route.slice(5)} shops={shops}/>:route.startsWith('toko/')?shop?<Reservation demoMode={demo} key={shop.id} storefront shops={[shop]} user={user} draft={draft.store===shop.id?draft:{...emptyReservation(),store:shop.id}} update={setDraft} login={()=>openLogin()}/>:<div className="empty"><h2>Toko belum tersedia</h2><a href="#toko-jinja">Kembali ke daftar</a></div>: <><Directory shops={shops} open={(s,basket)=>{if(basket)setDraft({...emptyReservation(),store:s.id,...basket});location.hash='toko/'+s.id}}><div><PublicPage demo={demo} route="layanan" user={user} login={()=>openLogin()} partnerLogin={()=>openLogin(true)}/></div><OrderGuide/><div id="reservasi"><Reservation demoMode={demo} shops={shops} user={user} login={()=>{returnRoute.current="reservasi";location.hash="masuk"}} draft={reservation} update={setReservation}/></div></Directory><div className="explore-sections">{publicLinks.slice(2).map(([path])=><div key={path} id={path}><PublicPage demo={demo} route={path} user={user} login={()=>openLogin(false,path)} partnerLogin={()=>openLogin(true)}/></div>)}<PaymentAndReviews/><FAQ/></div></>}</main>
 <footer className="jinja-footer">
   <div><a href="#" className="footer-brand"><img className="jinja-logo" src="/images/jinja-logo.png" alt="JINJA Laundry"/></a><p>Marketplace laundry Surabaya. Temukan mitra di sekitar rumah, bandingkan tarif, dan pantau cucianmu.</p></div>
   <nav aria-label="Menu footer"><strong>Jelajahi</strong><a href="#toko-jinja">Temukan toko</a><a href="#kemitraan">Kemitraan</a></nav>
   <nav aria-label="Bantuan pelanggan"><strong>Bantuan pelanggan</strong><a href="#privasi">Privasi pelanggan</a><a href="#lacak">Lacak cucian</a><a href="#faq">Pertanyaan umum</a><a href="#ketentuan">Ketentuan pemesanan</a></nav>
   <small>© {new Date().getFullYear()} JINJA LAUNDRY · Surabaya</small>
 </footer>
 </>
}
// Hubungkan App ke div root dalam frontend/index.html. React mengelola isi elemen ini.
initAppearance();
createRoot(document.getElementById('root')!).render(<App/>);
