import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,LocateFixed,MapPin,Map as MapIcon,List,Heart,ArrowUpRight,Navigation,Store,Clock3,ChevronLeft,ChevronRight} from 'lucide-react';
import {Comparison,FavoriteButton,useFavorites} from './Comparison';
import {serviceUnit} from './ServiceIcon';
import {durationHours,isOpen,minutesWIB,turnaround,coverage,quote,serviceKey,validQuantity,type BookingSelection,type BasketLine} from './compare';
import {OutletFeature,OutletStory} from './OutletFeature';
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
export default function Directory({demo,shops,open,children}:{demo:boolean;children:React.ReactNode;shops:Shop[];open:(s:Shop,basket?:BookingSelection)=>void}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('Semua layanan'),[map,setMap]=useState(false);
 const [coords,setCoords]=useState<[number,number]|null>(null),[note,setNote]=useState('');
 const [lines,setLines]=useState<BasketLine[]>([]);
 const [method,setMethod]=useState('all'),[area,setArea]=useState('');
 const [sort,setSort]=useState('default'),[onlySaved,setOnlySaved]=useState(false);
 const [page,setPage]=useState(1);
 const {favorites,toggle,temporary}=useFavorites();
 const ratings=useShopRatings();
 const [openOnly,setOpenOnly]=useState(false),[minRating,setMinRating]=useState(0);
 const [maxHours,setMaxHours]=useState(0),[maxCost,setMaxCost]=useState('');
 const [minute,setMinute]=useState(()=>minutesWIB());
 useEffect(()=>{
   const tick=()=>setMinute(minutesWIB());
   const timer=window.setInterval(tick,15000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
 },[]);
 const byRating=sort==='rating'||minRating?ratings:null;
 const openMinute=openOnly?minute:null;
 const byTime=sort==='time'||maxHours>0;
 const pickup=method==='pickup';
 const invalid=lines.some(line=>!validQuantity(line));
 const comparing=lines.length>0;
 const areas=[...new Set(shops.filter(s=>s.active).flatMap(coverage))].sort((a,b)=>a.localeCompare(b,'id'));
 const matchesOffer=(s:Service)=>s.available&&(filter==='Semua layanan'||s.unit===(filter==='Kiloan'?'kg':'pcs'));
 const options=[...new Map(shops.filter(s=>s.active).flatMap(s=>s.services).filter(matchesOffer).map(s=>[serviceKey(s),s])).values()];
 const quotes=useMemo(()=>new Map(shops.map(s=>[s.id,quote(s,lines,pickup,area)])),[shops,lines,pickup,area]);
 const hours=useMemo(()=>new Map(shops.map(shop=>{
   const basket=quotes.get(shop.id);
   return [shop.id,turnaround(basket?.services??shop.services.filter(matchesOffer),!!basket)];
 })),[shops,quotes,filter]);
 const results=useMemo(()=>shops.filter(shop=>{
   if(openMinute!==null&&!isOpen(shop.hours,openMinute))return false;
   if(minRating&&(byRating?.get(shop.id)?.average??0)<minRating)return false;
   if(maxHours&&(hours.get(shop.id)??Infinity)>maxHours)return false;
   if(comparing&&maxCost&&(quotes.get(shop.id)?.total??Infinity)>Number(maxCost))return false;
   if(!shop.active||onlySaved&&!favorites.includes(shop.id))return false;
   if(pickup&&(!shop.delivery||area&&!coverage(shop).includes(area)))return false;
   if(method==='dropoff'&&shop.delivery)return false;
   if(comparing?!quotes.get(shop.id):filter!=='Semua layanan'&&!shop.services.some(matchesOffer))return false;
   return [shop.name,shop.area,shop.address].join(' ').toLowerCase().includes(query.trim().toLowerCase());
 }).sort((a,b)=>{
   if(sort==='time')return (hours.get(a.id)??Infinity)-(hours.get(b.id)??Infinity);
   if(sort==='price')return (quotes.get(a.id)?.total??Infinity)-(quotes.get(b.id)?.total??Infinity);
   if(sort==='rating')return (byRating?.get(b.id)?.average??0)-(byRating?.get(a.id)?.average??0);
   if(sort==='distance'&&coords)return distance(...coords,a)-distance(...coords,b);
   if(sort==='name')return a.name.localeCompare(b.name,'id');
   return 0;
 }),[shops,query,filter,coords,method,area,onlySaved,favorites,comparing,quotes,sort,byRating,openMinute,minRating,maxHours,hours,maxCost]);
 const lowest=comparing?results.reduce((min,shop)=>Math.min(min,quotes.get(shop.id)?.total??Infinity),Infinity):Infinity;
 function reset(){
   setOpenOnly(false);setMinRating(0);setMaxHours(0);setMaxCost('');
   setQuery('');setFilter('Semua layanan');setMethod('all');setArea('');setLines([]);setOnlySaved(false);
   setSort('default');setNote('');setCoords(null);setPage(1);
 }
 function choose(shop:Shop){open(shop,quotes.get(shop.id)?.selection)}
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
 setNote('Mencari lokasi Anda…');navigator.geolocation.getCurrentPosition(p=>{setPage(1);setCoords([p.coords.latitude,p.coords.longitude]);setSort('distance');setNote('Jarak dihitung dalam garis lurus.')},()=>setNote('Lokasi belum tersedia. Anda tetap bisa mencari area.'),{timeout:10000});
 }
 return <div className="discovery"><OutletFeature shops={shops}/>
 <section id="toko-jinja" className="directory"><div className="sectionhead"><div><h2>Jelajahi toko</h2><p role="status">{results.length} toko{demo?" demo":""} di Surabaya</p></div><div className="switch"><button aria-pressed={!map} onClick={()=>setMap(false)}><List size={16}/>Daftar</button><button aria-pressed={map} onClick={()=>setMap(true)}><MapIcon size={16}/>Peta</button></div></div>
 <div className="directory-search"><div className="search"><Search size={20}/><input aria-label="Cari nama toko atau area" placeholder="Cari nama toko atau area…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>{query&&<button aria-label="Hapus pencarian" onClick={()=>{setQuery('');setPage(1)}}>×</button>}</div><button className="locate" onClick={locate}><LocateFixed size={16}/> Gunakan lokasi saya</button>{note&&<small role="status">{note}</small>}</div>
 <div className="store-filters" role="group" aria-label="Filter layanan">{['Semua layanan','Kiloan','Satuan'].map(name=><button type="button" key={name} aria-label={name} aria-pressed={filter===name} onClick={()=>{setFilter(name);setPage(1)}}>{name==='Semua layanan'?<>Semua<span className="filter-extra"> layanan</span></>:name}</button>)}</div>
 <details className="directory-options"><summary>Bandingkan biaya dan filter toko{(comparing||method!=='all'||onlySaved||openOnly||minRating>0||maxHours>0||sort!=='default')&&<small> · Aktif</small>}</summary>
 <div className="directory-tools">
   <Comparison options={options} lines={lines} change={next=>{
     setLines(next);setPage(1);
     if(!comparing&&sort==='default')setSort('price');
     if(!next.length)setMaxCost('');
     if(!next.length&&sort==='price')setSort('default');
   }}/>
   <label>Metode penyerahan
     <select value={method} onChange={e=>{setMethod(e.target.value);setArea('');setPage(1)}}>
       <option value="all">{comparing?'Antar sendiri':'Semua metode'}</option>
       <option value="pickup">Antar-jemput tersedia</option>
       <option value="dropoff">Hanya antar ke toko</option>
     </select>
   </label>
   {pickup&&<label>Wilayah jemput
     <select value={area} onChange={e=>{setArea(e.target.value);setPage(1)}}>
       <option value="">Semua wilayah</option>
       {areas.map(a=><option key={a}>{a}</option>)}
     </select>
   </label>}
   <label>Urutkan
     <select value={sort} onChange={e=>{setPage(1);setSort(e.target.value)}}>
       <option value="default">Urutan awal</option>
       {comparing&&<option value="price">Total termurah</option>}
       <option value="rating">Rating tertinggi</option>
       <option value="time">Pengerjaan tercepat</option>
       {coords&&<option value="distance">Terdekat</option>}
       <option value="name">Nama A–Z</option>
     </select>
   </label>
   <button aria-pressed={onlySaved} onClick={()=>{setOnlySaved(!onlySaved);setPage(1)}} title="Favorit di perangkat ini">
     <Heart size={17} aria-hidden="true"/> Favorit
   </button>
   <button className="clear-tools" onClick={reset}>Atur ulang</button>
 </div>
 <div className="directory-refine" role="group" aria-label="Saring toko">
   <label><input type="checkbox" checked={openOnly} onChange={e=>{setOpenOnly(e.target.checked);setPage(1)}}/>Buka sekarang</label>
   <label>Rating
     <select value={minRating} onChange={e=>{setMinRating(Number(e.target.value));setPage(1)}}>
       <option value="0">Semua</option>
       <option value="4">4 ke atas</option>
       <option value="4.5">4,5 ke atas</option>
     </select>
   </label>
   <label>Pengerjaan
     <select value={maxHours} onChange={e=>{setMaxHours(Number(e.target.value));setPage(1)}}>
       <option value="0">Semua durasi</option>
       {[24,48,72].map(h=><option key={h} value={h}>Maks. {h} jam</option>)}
     </select>
   </label>
   {comparing&&<label>Batas total (Rp)
     <input type="text" inputMode="numeric" value={maxCost} placeholder="Tanpa batas" onChange={e=>{setMaxCost(e.target.value.replace(/[^0-9]/g,''));setPage(1)}}/>
   </label>}
 </div></details>
 {byTime&&<p className="basket-note">{comparing?'Durasi mengikuti layanan terlama di keranjang.':'Durasi mengikuti layanan tercepat yang cocok.'} Rentang waktu dihitung dari batas atas, di luar waktu antar-jemput.</p>}
 {!!minRating&&!ratings&&<p role="status">Rating belum tersedia. Pilih semua rating untuk melihat toko.</p>}
 {temporary&&<p role="status">Favorit hanya tersimpan selama halaman ini terbuka.</p>}
 {onlySaved&&!temporary&&<p>Favorit tersimpan di peramban ini.</p>}
 {comparing&&<p className="basket-note" role="status">{invalid?'Masukkan jumlah positif hingga 1.000. Gunakan bilangan bulat untuk satuan dan maksimal dua angka desimal untuk kg.':
   'Hanya toko yang menyediakan seluruh pilihanmu. '+(pickup?'Total termasuk ongkir pulang-pergi.':'Total untuk antar sendiri.')+' Berat akhir mengikuti hasil timbang.'}</p>}
 {map&&<ShopMap coords={coords} shops={results} onOpen={choose}/>}
 {!invalid&&results.length===0&&<div className="empty"><Store/><h3>{shops.some(s=>s.active)?"Toko belum ditemukan":"Belum ada mitra aktif"}</h3><p>{shops.some(s=>s.active)?"Coba kata kunci lain atau atur ulang filter.":"Pemesanan dibuka setelah mitra pertama siap."}</p><button hidden={!shops.some(s=>s.active)} onClick={reset}>Tampilkan semua toko</button></div>}
 <div className="cards" ref={cards} tabIndex={-1} role="group" aria-label={'Daftar toko, halaman '+currentPage}>{visibleShops.map(s=>{
 const estimate=quotes.get(s.id);
 const offer=s.services.filter(matchesOffer).sort((a,b)=>(byTime?durationHours(a)-durationHours(b):0)||a.price-b.price)[0];
 const opened=isOpen(s.hours,minute);
 return <article className="store-result" key={s.id}>
   <button className="shopcard" onClick={()=>choose(s)}>
     {s.photo&&<div className="shopphoto"><img src={s.photo} alt="" loading="lazy"/></div>}
     <span className="shop-area"><MapPin size={15}/>{s.area}</span>
     <div className="shopbody">
       <h3>{s.name}</h3>
       <small className="directory-hours" data-open={opened}>
         {opened!==null&&<strong>{opened?'Buka':'Tutup'} · </strong>}{s.hours||'Jam buka belum tersedia'}
       </small>
       {ratings&&<small className="store-rating">{ratingText(ratings.get(s.id))}</small>}
       <small className="directory-method-info">{s.delivery?'Antar-jemput · '+rupiah(s.delivery.fee)+' pulang-pergi':'Hanya antar ke toko'}</small>
       {estimate?<>
         {estimate.services.map(item=><div className="shop-facts" key={item.id}>
           <p>{item.name} · {estimate.selection.amounts[item.id]} {serviceUnit(item)} × {rupiah(item.price)}</p>
           <small className="store-eta"><Clock3 size={14}/>{item.eta}</small>
         </div>)}
         {pickup&&<small>Cucian {rupiah(estimate.laundry)} + ongkir {rupiah(estimate.fee)}</small>}
       </>:<div className="shop-facts">
         <p>{offer?.name||'Belum ada layanan aktif'}</p>
         {offer&&<small className="store-eta"><Clock3 size={14}/>{offer.eta}</small>}
       </div>}
       <div className="cardbottom"><span>
         {results.length>1&&estimate?.total===lowest&&<small className="lowest-price">Total terendah</small>}
         {estimate?<>Estimasi <b>{rupiah(estimate.total)}</b></>:offer&&<>{byTime?'Tarif':'Mulai'} <b>{rupiah(offer.price)}</b>/{serviceUnit(offer)}</>}
         {coords&&<small><Navigation size={11}/> {distance(...coords,s).toFixed(1)} km</small>}
       </span><ArrowUpRight size={18}/></div>
     </div>
   </button>
   <FavoriteButton name={s.name} active={favorites.includes(s.id)} toggle={()=>toggle(s.id)}/>
 </article>})}</div>
 {pageCount>1&&<nav className="directory-pages" aria-label="Halaman daftar toko">
   <button aria-label="Sebelumnya" disabled={currentPage===1} onClick={()=>changePage(currentPage-1)}><ChevronLeft aria-hidden="true"/><span>Sebelumnya</span></button>
   {Array.from({length:pageCount},(_,i)=>i+1).map(n=><button key={n} aria-current={currentPage===n?'page':undefined} aria-label={'Halaman '+n} onClick={()=>changePage(n)}>{n}</button>)}
   <button aria-label="Selanjutnya" disabled={currentPage===pageCount} onClick={()=>changePage(currentPage+1)}><span>Selanjutnya</span><ChevronRight aria-hidden="true"/></button>
 </nav>}
 </section>{children}<LaundryGuide/><OutletStory shops={shops}/></div>
}
