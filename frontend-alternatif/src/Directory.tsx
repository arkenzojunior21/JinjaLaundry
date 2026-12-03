import {useMemo,useState} from 'react';
import {Search,LocateFixed,MapPin,Map,List,ChevronRight,Navigation,Store,ArrowUpRight,Clock3,Layers,Tags,CalendarDays,PackageCheck} from 'lucide-react';
import '@fontsource-variable/baloo-2';
import './discovery.css';
import {Benefits} from './ExploreExtras';
import {ShopMap} from './ShopMap';
import {rupiah,type Shop} from './api';
function distance(lat:number,lng:number,s:Shop){
 const rad=Math.PI/180, a=Math.sin((s.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lng-lng)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(a));
}
const shortcuts = [
 {Icon:Store,label:'Toko mitra',path:'toko-jinja'},
 {Icon:Layers,label:'Jenis cucian',path:'layanan'},
 {Icon:Tags,label:'Tarif laundry',path:'harga'},
 {Icon:CalendarDays,label:'Reservasi',path:'reservasi'},
 {Icon:PackageCheck,label:'Lacak cucian',path:'lacak'}
];
export default function Directory({staff,demo,shops,open,children}:{staff:boolean;demo:boolean;children:React.ReactNode;shops:Shop[];open:(s:Shop)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('Semua layanan'),[map,setMap]=useState(false);
 const [coords,setCoords]=useState<[number,number]|null>(null),[note,setNote]=useState('');
 const results=useMemo(()=>shops.filter(s=>s.active&&[s.name,s.area,s.address].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(filter==='Semua layanan'||s.services.some(v=>v.available&&v.unit===(filter==='Kiloan'?'kg':'pcs')))).sort((a,b)=>coords?distance(...coords,a)-distance(...coords,b):0),[shops,query,filter,coords]);
 function locate(){
 if(!navigator.geolocation){setNote('Lokasi tidak tersedia. Cari berdasarkan nama area.');return}
 setNote('Mencari lokasi Anda…');navigator.geolocation.getCurrentPosition(p=>{setCoords([p.coords.latitude,p.coords.longitude]);setNote('Diurutkan dari lokasi Anda.')},()=>setNote('Lokasi belum tersedia. Anda tetap bisa mencari area.'),{timeout:10000});
 }
 function showMap(){setMap(true);document.getElementById('toko-jinja')?.scrollIntoView({block:'start'})}
 return <div className="discovery"><section className="linen-hero">
 <div className="linen-copy"><span className="linen-area"><MapPin size={16}/> Surabaya, Jawa Timur</span>
 <h1>Laundry dekat <em>rumah.</em></h1>
 <p>Temukan toko, bandingkan tarif, dan pantau cucianmu sampai siap diambil.</p>
 <div className="tide-actions"><a className="tide-cta" href="#toko-jinja">Jelajahi toko <ArrowUpRight size={17}/></a><a href={staff?'#ruang':'#pesanan'}>{staff?'Ruang kerja':'Pesanan saya'}</a></div></div>
 <figure className="linen-photo"><img src="/images/linen-hand.webp" alt="Tumpukan linen dan kemeja bergaris di atas telapak tangan" fetchPriority="high"/></figure>
 </section>
 <section className="tide-band"><div className="tide-band-head"><h2>Layanan <em>laundry.</em></h2><button onClick={showMap}><MapPin size={18}/> Lihat peta Surabaya</button></div>
 <nav aria-label="Panduan layanan">{shortcuts.map(({Icon,label,path})=><a key={path} href={'#'+path}><Icon size={28} strokeWidth={1.35}/><span>{label}</span></a>)}</nav></section>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko laundry</h2><p>{results.length} toko{demo?" demo":""} di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><Map size={16}/>Peta</button></div></div>
 <div className="directory-search"><label className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>setQuery('')}>×</button>}</label><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div>
 <div className="store-filters" role="group" aria-label="Filter layanan">{['Semua layanan','Kiloan','Satuan'].map(name=><button type="button" key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name}</button>)}</div>
 {map&&<ShopMap coords={coords} shops={results} onOpen={open}/>}
 {results.length===0&&<div className="empty"><Store/><h3>Toko belum ditemukan</h3><p>Coba nama area lain atau tampilkan semua layanan.</p><button onClick={()=>{setQuery('');setFilter('Semua layanan')}}>Tampilkan semua toko</button></div>}
 <div className="cards">{results.map(s=>{
 const offer=s.services.filter(v=>v.available&&(filter==='Semua layanan'||v.unit===(filter==='Kiloan'?'kg':'pcs'))).sort((a,b)=>a.price-b.price)[0];
 return <button className="shopcard" key={s.id} onClick={()=>open(s)}><div className="shopphoto"><img src={s.photo} alt="" loading="lazy"/><span><MapPin size={13}/>{s.area}</span></div><div className="shopbody"><h3>{s.name}</h3><p>{offer?.name||'Belum ada layanan aktif'}</p>{offer&&<small className="store-eta"><Clock3 size={14}/>{offer.eta}</small>}<div className="cardbottom"><span>{offer&&<>Mulai <b>{rupiah(offer.price)}</b>/{offer.unit}</>}{coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}</span><ChevronRight size={18}/></div></div></button>})}</div></section><Benefits onMap={showMap}/>{children}</div>
}
