import {LaundryArt} from './LaundryArt';
import {useMemo,useState} from 'react';
import {Search,LocateFixed,MapPin,Map,List,ChevronRight,Navigation,Store,Shirt,Layers,ShoppingBasket,Sparkles,Waves,ClipboardList,Scale} from 'lucide-react';
import '@fontsource-variable/baloo-2';
import './discovery.css';
import {Benefits} from './ExploreExtras';
import {ShopMap} from './ShopMap';
import {rupiah,type Shop} from './api';
function distance(lat:number,lng:number,s:Shop){
 const rad=Math.PI/180, a=Math.sin((s.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lng-lng)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(a));
}
export default function Directory({demo,shops,open,children}:{demo:boolean;children:React.ReactNode;shops:Shop[];open:(s:Shop)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('Semua layanan'),[map,setMap]=useState(false);
 const [coords,setCoords]=useState<[number,number]|null>(null),[note,setNote]=useState('');
 const results=useMemo(()=>shops.filter(s=>s.active&&[s.name,s.area,s.address].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(filter==='Semua layanan'||s.services.some(v=>v.available&&v.unit===(filter==='Kiloan'?'kg':'pcs')))).sort((a,b)=>coords?distance(...coords,a)-distance(...coords,b):0),[shops,query,filter,coords]);
 function locate(){
 if(!navigator.geolocation){setNote('Lokasi tidak tersedia. Cari berdasarkan nama area.');return}
 setNote('Mencari lokasi Anda…');navigator.geolocation.getCurrentPosition(p=>{setCoords([p.coords.latitude,p.coords.longitude]);setNote('Diurutkan dari lokasi Anda.')},()=>setNote('Lokasi belum tersedia. Anda tetap bisa mencari area.'),{timeout:10000});
 }
 function showMap(){setMap(true);document.getElementById('toko-jinja')?.scrollIntoView({block:'start'})}
 return <div className="discovery"><section className="hero"><div className="hero-copy">
   <span className="location"><MapPin size={17}/> Halo, Surabaya!</span>
   <h1>Temukan laundry<br/>pilihanmu di<br/>Surabaya.</h1>
   <p>Bandingkan layanan dan harga mitra JINJA, lalu pesan di toko yang cocok untuk cucianmu.</p>
   <div className="hero-actions"><a href="#reservasi">Reservasi laundry</a><a href="#toko-jinja" onClick={showMap}>Cari toko terdekat</a></div>
   <div className="hero-facts"><span><b>{shops.filter(shop=>shop.active).length}</b>toko mitra{demo?" demo":""}</span><span><b>Kiloan</b>harga per kg</span><span><b>Satuan</b>harga per item</span></div>
 </div><div className="wash-scene">
 <div className="sun-disc"/><span className="soap-bubbles" aria-hidden="true"><i/><i/><i/><i/><i/></span><img className="hero-person" src="/images/jinja-laundry-hero.webp" alt="" width="720" height="794"/>
 <span className="wash-label"><Shirt/><span><b>Kiloan &amp; satuan</b><small>Pilih sesuai cucian</small></span></span>
 <button className="pin-sticker" onClick={showMap}><MapPin/><span><b>Toko terdekat</b><small>Lihat peta Surabaya</small></span></button></div></section>
 <div className="laundry-ribbon" aria-hidden="true">
   <div className="ribbon-track">
     {[0,1].map(copy=><div className="ribbon-group" key={copy}>
       {Array.from({length:5},(_,i)=><span key={i}>✦　 Cuci lipat　　 ✦　 Laundry satuan　　 ✦　 Cuci setrika　　 </span>)}
     </div>)}
   </div>
 </div>
 <Benefits/>
 {children}<section className="service-shelf" aria-label="Pilihan layanan"><h2>Cucianmu<br/>yang mana?</h2><div className="service-options">{([{name:'Semua layanan',Icon:ShoppingBasket,desc:'Lihat semua toko'},{name:'Kiloan',Icon:Layers,desc:'Harga per kg'},{name:'Satuan',Icon:Shirt,desc:'Harga per item'}]).map(({name,desc})=><button key={name} aria-pressed={filter===name} onClick={()=>{setFilter(name);document.getElementById('toko-jinja')?.scrollIntoView({block:'start'})}}><LaundryArt name={name}/><span><strong>{name}</strong><small>{desc}</small></span></button>)}</div></section>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko laundry</h2><p>{results.length} toko{demo?" demo":""} di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><Map size={16}/>Peta</button></div></div>
 <div className="directory-search"><label className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>setQuery('')}>×</button>}</label><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div>
 {map&&<ShopMap coords={coords} shops={results} onOpen={open}/>}
 {results.length===0&&<div className="empty"><Store/><h3>Toko belum ditemukan</h3><p>Coba nama area lain atau tampilkan semua layanan.</p><button onClick={()=>{setQuery('');setFilter('Semua layanan')}}>Tampilkan semua toko</button></div>}
 <div className="cards">{results.map(s=>{
 const offer=s.services.filter(v=>v.available&&(filter==='Semua layanan'||v.unit===(filter==='Kiloan'?'kg':'pcs'))).sort((a,b)=>a.price-b.price)[0];
 return <button className="shopcard" key={s.id} onClick={()=>open(s)}><div className="shopphoto"><img src={s.photo} alt={s.name}/><span><MapPin size={13}/>{s.area}</span></div><div className="shopbody"><h3>{s.name}</h3><p>{offer?offer.name+' · '+offer.eta:'Belum ada layanan aktif'}</p><div className="cardbottom"><span>{offer&&<>Mulai <b>{rupiah(offer.price)}</b>/{offer.unit}</>}{coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}</span><ChevronRight size={18}/></div></div></button>})}</div></section></div>
}
