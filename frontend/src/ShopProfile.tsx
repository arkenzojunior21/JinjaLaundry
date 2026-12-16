import {useEffect,useState} from 'react';
import {Heart,Share2,Truck,Store} from 'lucide-react';
import {useFavorites} from './Comparison';
import {rupiah,type Shop} from './api';
import './shop-profile.css';

const hour=(n:number)=>String(n).padStart(2,'0')+':00';
const day=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'});

export function ShopProfile({shop}:{shop:Shop}){
 const {favorites,toggle,temporary}=useFavorites();
 const saved=favorites.includes(shop.id);
 const [feedback,setFeedback]=useState('');
 const [manual,setManual]=useState(false);
 const {name,area,delivery,hours}=shop;
 const title=name+' · '+area+', Surabaya | JINJA Laundry';
 // Tautan hanya membawa identitas toko, tanpa parameter sesi atau isian formulir.
 const url=location.origin+location.pathname+'#toko/'+encodeURIComponent(shop.id);
 const method=delivery?'Antar-jemput '+delivery.area+' · '+rupiah(delivery.fee)+' pulang-pergi':'Antar dan ambil sendiri di toko';
 const description=[name,shop.address,hours,method].filter(Boolean).join(' · ');
 useEffect(()=>{
   const previousTitle=document.title;
   const meta=document.querySelector<HTMLMetaElement>('meta[name="description"]');
   const previousDescription=meta?.content;
   document.title=title;
   if(meta)meta.content=description;
   return ()=>{
     document.title=previousTitle;
     if(meta&&previousDescription!==undefined)meta.content=previousDescription;
   };
 },[title,description]);

 async function share(){
   setFeedback('');setManual(false);
   if(navigator.share){
     try{await navigator.share({title,url});return}
     catch(error){if(error instanceof DOMException&&error.name==='AbortError')return}
   }
   try{await navigator.clipboard.writeText(url);setFeedback('Tautan toko disalin.')}
   catch{setManual(true)}
 }
 const holidays=(delivery?.holidays||'').split(',').map(d=>new Date(d.trim()+'T23:59:59+07:00'))
   .filter(d=>d.getTime()>=Date.now()).sort((a,b)=>a.getTime()-b.getTime());
 return <section className="shop-profile" aria-label="Informasi layanan toko">
   <div className="shop-delivery">
     {delivery?<Truck aria-hidden="true" size={21}/>:<Store aria-hidden="true" size={21}/>}
     <div><strong>{method}</strong>
       {delivery&&delivery.start!=null&&delivery.end!=null&&<small>Jam antar-jemput {hour(delivery.start)}–{hour(delivery.end)} WIB</small>}
       {holidays.length>0&&<small>Antar-jemput libur pada {holidays.map(d=>day.format(d)).join(', ')}</small>}
     </div>
   </div>
   <div className="shop-actions">
     <button type="button" aria-pressed={saved} onClick={()=>toggle(shop.id)} title="Favorit di perangkat ini">
       <Heart size={17} aria-hidden="true" fill={saved?'currentColor':'none'}/>Favorit
     </button>
     <button type="button" onClick={share}><Share2 size={17} aria-hidden="true"/>Bagikan toko</button>
   </div>
   {temporary&&<small role="status">Favorit hanya tersimpan selama halaman ini terbuka.</small>}
   {feedback&&<small role="status">{feedback}</small>}
   {manual&&<label>Salin tautan toko<input readOnly autoFocus value={url} onFocus={event=>event.target.select()}/></label>}
 </section>;
}
