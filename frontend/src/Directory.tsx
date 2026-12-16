import {useMemo,useRef,useState} from 'react';
import {Search,LocateFixed,MapPin,Map,List,ArrowUpRight,Navigation,Store,Clock3,ChevronLeft,ChevronRight} from 'lucide-react';
import {garments} from './GarmentGallery';
import {OutletFeature} from './OutletFeature';
import './discovery.css';
import {motionPaused} from './motion';
import {LaundryGuide} from './ExploreExtras';
import {ratingText,useShopRatings} from './Reviews';
import {ShopMap} from './ShopMap';
import {rupiah,type Shop,type Service} from './api';
const shopsPerPage=8;

// Jarak dari koordinat membantu mengurutkan toko terdekat. Nilai ini bukan jarak tempuh jalan raya.
function distance(lat:number,lng:number,s:Shop){
 const rad=Math.PI/180, a=Math.sin((s.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lng-lng)*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(a));
}
export default function Directory({demo,shops,open,children}:{demo:boolean;children:React.ReactNode;shops:Shop[];open:(s:Shop)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('Semua layanan'),[map,setMap]=useState(false);
 const [coords,setCoords]=useState<[number,number]|null>(null),[note,setNote]=useState('');
 const [selected,setSelected]=useState<string[]>([]);
 const [method,setMethod]=useState('all');
 const [page,setPage]=useState(1);
 const ratings=useShopRatings();
 // useMemo menghitung ulang hasil ketika data atau filter berubah, tanpa mengubah katalog asli.
 const matchesOffer=(service:Service)=>service.available
   && (filter==='Semua layanan'||service.unit===(filter==='Kiloan'?'kg':'pcs'))
   && (!selected.length||selected.includes(service.name));
 const results=useMemo(()=>shops.filter(shop=>{
   const matchesMethod=method==='all'||(method==='pickup')===Boolean(shop.delivery);
   const matchesService=(!selected.length&&filter==='Semua layanan')||shop.services.some(matchesOffer);
   const matchesSearch=[shop.name,shop.area,shop.address].join(' ').toLowerCase().includes(query.trim().toLowerCase());
   return shop.active&&matchesMethod&&matchesService&&matchesSearch;
 }).sort((a,b)=>coords?distance(...coords,a)-distance(...coords,b):0),[shops,query,filter,coords,method,selected]);
 const pageCount=Math.ceil(results.length/shopsPerPage);
 const currentPage=Math.min(page,Math.max(1,pageCount));
 const start=(currentPage-1)*shopsPerPage;
 const visibleShops=results.slice(start,start+shopsPerPage);
 const cards=useRef<HTMLDivElement>(null);
 // Sesudah pindah halaman, kembalikan perhatian ke awal daftar meski jumlah kartu berubah.
 function changePage(next:number){
   setPage(next);
   const grid=cards.current;
   grid?.focus({preventScroll:true});
   grid?.scrollIntoView({block:'start',behavior:motionPaused()?'instant':'smooth'});
 }
 // Lokasi baru diminta ketika pengguna menekan tombol. Pencarian teks tetap bisa dipakai tanpa izin lokasi.
 function locate(){
 if(!navigator.geolocation){setNote('Lokasi tidak tersedia. Cari berdasarkan nama area.');return}
 setNote('Mencari lokasi Anda…');navigator.geolocation.getCurrentPosition(p=>{setPage(1);setCoords([p.coords.latitude,p.coords.longitude]);setNote('Diurutkan dari lokasi Anda.')},()=>setNote('Lokasi belum tersedia. Anda tetap bisa mencari area.'),{timeout:10000});
 }
 return <div className="discovery"><OutletFeature shops={shops}/>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko</h2><p>{results.length} toko{demo?" demo":""} di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><Map size={16}/>Peta</button></div></div>
 <div className="directory-search"><label className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>{setQuery('');setPage(1)}}>×</button>}</label><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div>
 <div className="store-filters" role="group" aria-label="Filter layanan">{['Semua layanan','Kiloan','Satuan'].map(name=><button type="button" key={name} aria-label={name} aria-pressed={filter===name} onClick={()=>{setFilter(name);setPage(1)}}>{name==='Semua layanan'?<>Semua<span className="filter-extra"> layanan</span></>:name}</button>)}</div>
 <fieldset className="garment-filter"><legend>Jenis cucian</legend>
   {garments.map(({name})=><label key={name}><input type="checkbox" checked={selected.includes(name)}
     onChange={event=>{setSelected(event.target.checked?[...selected,name]:selected.filter(item=>item!==name));setPage(1)}}/>{name}</label>)}
 </fieldset>
 <label className="directory-method">Metode penyerahan
   <select value={method} onChange={e=>{setMethod(e.target.value);setPage(1)}}>
     <option value="all">Semua metode</option>
     <option value="pickup">Antar-jemput tersedia</option>
     <option value="dropoff">Hanya antar ke toko</option>
   </select>
 </label>
 {map&&<ShopMap coords={coords} shops={results} onOpen={open}/>}
 {results.length===0&&<div className="empty"><Store/><h3>{shops.some(s=>s.active)?"Toko belum ditemukan":"Belum ada mitra aktif"}</h3><p>{shops.some(s=>s.active)?"Coba kata kunci lain atau atur ulang filter.":"Pemesanan dibuka setelah mitra pertama siap."}</p><button hidden={!shops.some(s=>s.active)} onClick={()=>{setQuery('');setFilter('Semua layanan');setMethod('all');setSelected([]);setPage(1)}}>Tampilkan semua toko</button></div>}
 <div className="cards" ref={cards} tabIndex={-1} role="group" aria-label={'Daftar toko, halaman '+currentPage}>{visibleShops.map(s=>{
 const offer=s.services.filter(matchesOffer).sort((a,b)=>a.price-b.price)[0];
 return <button className="shopcard" key={s.id} onClick={()=>open(s)}>{s.photo && <div className="shopphoto"><img src={s.photo} alt="" loading="lazy"/></div>}<span className="shop-area"><MapPin size={15}/>{s.area}</span><div className="shopbody"><h3>{s.name}</h3>{ratings&&<small className="store-rating">{ratingText(ratings.get(s.id))}</small>}<small className="directory-method-info">{s.delivery?'Antar-jemput · '+rupiah(s.delivery.fee)+' pulang-pergi':'Hanya antar ke toko'}</small><div className="shop-facts"><p>{offer?.name||'Belum ada layanan aktif'}</p>{offer&&<small className="store-eta"><Clock3 size={14}/>{offer.eta}</small>}</div><div className="cardbottom"><span>{offer&&<>Mulai <b>{rupiah(offer.price)}</b>/{offer.unit}</>}{coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}</span><ArrowUpRight size={18}/></div></div></button>})}</div>
 {pageCount>1&&<nav className="directory-pages" aria-label="Halaman daftar toko">
   <button aria-label="Sebelumnya" disabled={currentPage===1} onClick={()=>changePage(currentPage-1)}><ChevronLeft aria-hidden="true"/><span>Sebelumnya</span></button>
   {Array.from({length:pageCount},(_,i)=>i+1).map(n=><button key={n} aria-current={currentPage===n?'page':undefined} aria-label={'Halaman '+n} onClick={()=>changePage(n)}>{n}</button>)}
   <button aria-label="Selanjutnya" disabled={currentPage===pageCount} onClick={()=>changePage(currentPage+1)}><span>Selanjutnya</span><ChevronRight aria-hidden="true"/></button>
 </nav>}
 </section><LaundryGuide/>{children}</div>
}
