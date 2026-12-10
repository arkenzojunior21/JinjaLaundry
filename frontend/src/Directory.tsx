import {useMemo,useState} from 'react';
import {Search,LocateFixed,MapPin,Map,List,ArrowUpRight,Navigation,Store,Clock3} from 'lucide-react';
import {OutletFeature} from './OutletFeature';
import './discovery.css';
import {LaundryGuide} from './ExploreExtras';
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
 return <div className="discovery"><OutletFeature shops={shops}/>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko</h2><p>{results.length} toko{demo?" demo":""} di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><Map size={16}/>Peta</button></div></div>
 <div className="directory-search"><label className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>setQuery('')}>×</button>}</label><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div>
 <div className="store-filters" role="group" aria-label="Filter layanan">{['Semua layanan','Kiloan','Satuan'].map(name=><button type="button" key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name}</button>)}</div>
 {map&&<ShopMap coords={coords} shops={results} onOpen={open}/>}
 {results.length===0&&<div className="empty"><Store/><h3>{shops.some(s=>s.active)?"Toko belum ditemukan":"Belum ada mitra aktif"}</h3><p>{shops.some(s=>s.active)?"Coba nama area lain atau tampilkan semua layanan.":"Pemesanan dibuka setelah mitra pertama siap."}</p><button hidden={!shops.some(s=>s.active)} onClick={()=>{setQuery('');setFilter('Semua layanan')}}>Tampilkan semua toko</button></div>}
 <div className="cards">{results.map(s=>{
 const offer=s.services.filter(v=>v.available&&(filter==='Semua layanan'||v.unit===(filter==='Kiloan'?'kg':'pcs'))).sort((a,b)=>a.price-b.price)[0];
 return <button className="shopcard" key={s.id} onClick={()=>open(s)}>{s.photo && <div className="shopphoto"><img src={s.photo} alt="" loading="lazy"/></div>}<span className="shop-area"><MapPin size={15}/>{s.area}</span><div className="shopbody"><h3>{s.name}</h3><div className="shop-facts"><p>{offer?.name||'Belum ada layanan aktif'}</p>{offer&&<small className="store-eta"><Clock3 size={14}/>{offer.eta}</small>}</div><div className="cardbottom"><span>{offer&&<>Mulai <b>{rupiah(offer.price)}</b>/{offer.unit}</>}{coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}</span><ArrowUpRight size={18}/></div></div></button>})}</div></section><LaundryGuide/>{children}</div>
}
