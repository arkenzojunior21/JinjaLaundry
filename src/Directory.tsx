import {useMemo,useState} from 'react';
import {Search,LocateFixed,MapPin,Map,List,ChevronRight,Navigation,Store,Shirt,Layers,ShoppingBasket,Sparkles,Waves,ClipboardList,Scale} from 'lucide-react';
import '@fontsource-variable/baloo-2';
import './discovery.css';
import {extraLinks} from './ExploreExtras';
import {ShopMap} from './ShopMap';
import {rupiah,type Shop} from './api';
function distance(lat:number,lng:number,s:Shop){
 const rad=Math.PI/180, a=Math.sin((s.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lng-lng)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(a));
}
export default function Directory({shops,open}:{shops:Shop[];open:(s:Shop)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('Semua layanan'),[map,setMap]=useState(false);
 const [coords,setCoords]=useState<[number,number]|null>(null),[note,setNote]=useState('');
 const results=useMemo(()=>shops.filter(s=>s.active&&[s.name,s.area,s.address].join(' ').toLowerCase().includes(query.trim().toLowerCase())&&(filter==='Semua layanan'||s.services.some(v=>v.available&&v.unit===(filter==='Kiloan'?'kg':'pcs')))).sort((a,b)=>coords?distance(...coords,a)-distance(...coords,b):0),[shops,query,filter,coords]);
 function locate(){
 if(!navigator.geolocation){setNote('Lokasi tidak tersedia. Cari berdasarkan nama area.');return}
 setNote('Mencari lokasi Anda…');navigator.geolocation.getCurrentPosition(p=>{setCoords([p.coords.latitude,p.coords.longitude]);setNote('Diurutkan dari lokasi Anda.')},()=>setNote('Lokasi belum tersedia. Anda tetap bisa mencari area.'),{timeout:10000});
 }
 function showMap(){setMap(true);document.getElementById('toko-jinja')?.scrollIntoView({block:'start'})}
 return <div className="discovery"><section className="hero"><div className="hero-copy"><span className="location"><MapPin size={15}/> SURABAYA</span><h1>Temukan laundry<br/><em>di dekatmu.</em></h1><p>Bandingkan layanan dan harga dari toko laundry di sekitar Anda.</p><label className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>setQuery('')}>×</button>}</label><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div><div className="wash-scene"><div className="sun-disc"/><span className="foam foam-a"/><span className="foam foam-b"/><span className="foam foam-c"/><Sparkles className="scene-star" aria-hidden="true"/><div className="washer" aria-hidden="true"><div className="washer-head"><b>JINJA</b><i/><i/></div><div className="porthole"><Shirt/><Waves/></div><div className="vent"/></div><span className="shirt-tag" aria-hidden="true"><Shirt/></span><button className="pin-sticker" onClick={showMap}><MapPin/> Lihat peta toko</button></div></section>
 <nav className="site-links directory-links" aria-label="Panduan dan layanan">{[...extraLinks,['ketentuan','Ketentuan']].map(([path,label])=><a key={path} href={'#'+path}>{label}</a>)}</nav><section className="service-shelf" aria-label="Pilihan layanan"><h2>Cucianmu<br/>yang mana?</h2><div className="service-options">{([{name:'Semua layanan',Icon:ShoppingBasket,desc:'Lihat semua toko'},{name:'Kiloan',Icon:Layers,desc:'Harga per kg'},{name:'Satuan',Icon:Shirt,desc:'Harga per item'}]).map(({name,Icon,desc})=><button key={name} aria-pressed={filter===name} onClick={()=>{setFilter(name);document.getElementById('toko-jinja')?.scrollIntoView({block:'start'})}}><span className="service-symbol"><Icon/></span><span><strong>{name}</strong><small>{desc}</small></span></button>)}</div></section>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko laundry</h2><p>{results.length} toko demo di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><Map size={16}/>Peta</button></div></div>
 {map&&<ShopMap shops={results} onOpen={open}/>}
 {results.length===0&&<div className="empty"><Store/><h3>Toko belum ditemukan</h3><p>Coba nama area lain atau tampilkan semua layanan.</p><button onClick={()=>{setQuery('');setFilter('Semua layanan')}}>Tampilkan semua toko</button></div>}
 <div className="cards">{results.map(s=>{
 const offer=s.services.filter(v=>v.available&&(filter==='Semua layanan'||v.unit===(filter==='Kiloan'?'kg':'pcs'))).sort((a,b)=>a.price-b.price)[0];
 return <button className="shopcard" key={s.id} onClick={()=>open(s)}><div className="shopphoto"><img src={s.photo} alt={s.name}/><span><MapPin size={13}/>{s.area}</span></div><div className="shopbody"><h3>{s.name}</h3><p>{offer?offer.name+' · '+offer.eta:'Belum ada layanan aktif'}</p><div className="cardbottom"><span>{offer&&<>Mulai <b>{rupiah(offer.price)}</b>/{offer.unit}</>}{coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}</span><ChevronRight size={18}/></div></div></button>})}</div></section><section className="howto"><h2>Cara pesan di Jinja</h2><div>{[{Icon:MapPin,title:"Temukan toko",body:"Cari area di Surabaya atau pilih pin di peta."},{Icon:Scale,title:"Bandingkan harga",body:"Periksa tarif per kg atau per item di toko pilihanmu."},{Icon:ClipboardList,title:"Pesan dan pantau",body:"Konfirmasi cucian, lalu lihat progresnya di Pesanan saya."}].map(({Icon,title,body})=><article key={title}><Icon aria-hidden="true"/><h3>{title}</h3><p>{body}</p></article>)}</div></section></div>
}
