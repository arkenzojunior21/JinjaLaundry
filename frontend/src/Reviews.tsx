// Bedakan ringkasan rating toko, daftar ulasan, dan form penilaian setelah pesanan selesai.
import {motionPaused} from './motion';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {api,errorText} from './api';

type Feedback={rating:number;comment:string};
type Published=Feedback&{id:string;author:string;shopId:string;shop:string;area:string;services:string[];demo:boolean;created_at:string};
type Page={reviews:Published[];next:string|null};
const day=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'});
function stars(rating:number){return <span className="rating-gold">{'★'.repeat(rating)}<span>{'☆'.repeat(5-rating)}</span></span>}

type ShopRating={shopId:string;average:number;count:number;demoCount:number};

export function useShopRatings(enabled=true){
 const [ratings,setRatings]=useState<Map<string,ShopRating>|null>(null);
 useEffect(()=>{
   if(!enabled)return;
   let active=true, sequence=0;
   async function refresh(){
     if(document.hidden)return;
     const request=++sequence;
     try{
       const rows=await api<ShopRating[]>('/api/ratings');
       if(active&&request===sequence)setRatings(new Map(rows.map(row=>[row.shopId,row])));
     }catch{/* Keep the last successful ratings while offline. */}
   }
   const changed=(event:StorageEvent)=>{if(event.key==='jinja-review-updated')void refresh()};
   void refresh();
   // Muat ulang rating berkala agar ulasan baru dapat memengaruhi kartu toko.
   const interval=window.setInterval(refresh,5000);
   document.addEventListener('visibilitychange',refresh);
   window.addEventListener('storage',changed);
   window.addEventListener('jinja-review-updated',refresh);
   return ()=>{
     active=false;
     window.clearInterval(interval);
     document.removeEventListener('visibilitychange',refresh);
     window.removeEventListener('storage',changed);
     window.removeEventListener('jinja-review-updated',refresh);
   };
 },[enabled]);
 return ratings;
}

export function ratingText(rating?:ShopRating){
 if(!rating)return 'Belum ada ulasan';
 const label=rating.demoCount===rating.count?' ulasan demo':' ulasan';
 return <><span className="rating-gold">★</span> {rating.average.toLocaleString('id-ID',{minimumFractionDigits:1})+' · '+rating.count+label+
   (rating.demoCount>0&&rating.demoCount<rating.count?' ('+rating.demoCount+' demo)':'')}</>;
}

export function ReviewList({shop}:{shop?:string}){
 const [page,setPage]=useState<Page|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const track=useRef<HTMLDivElement>(null);
 function slide(direction:number){
   const row=track.current;
   if(!row||!row.children.length)return;
   const cards=Array.from(row.children);
   const left=row.getBoundingClientRect().left;
   // Cari kartu yang sedang terlihat sebelum menggeser deretan ulasan dengan tombol panah.
   const current=cards.findIndex(card=>card.getBoundingClientRect().right>left+4);
   const atEnd=row.scrollLeft+row.clientWidth>=row.scrollWidth-2;
   const target=direction>0&&atEnd?0:direction<0&&row.scrollLeft<2?cards.length-1:Math.max(0,Math.min(cards.length-1,current+direction));
   row.scrollBy({left:cards[target].getBoundingClientRect().left-left,behavior:motionPaused()?'instant':'smooth'});
 }
 const ratings=useShopRatings(Boolean(shop));
 const rating=shop ? ratings?.get(shop) : undefined;
 const count=rating?.count;
 const url='/api/reviews'+(shop?'?shop='+encodeURIComponent(shop):'');
 useEffect(()=>{
   let active=true;
   setError('');
   api<Page>(url).then(result=>{if(active)setPage(previous=>{
     if(!previous||!shop)return result;
     const firstIds=new Set(result.reviews.map(r=>r.id));
     const older=previous.reviews.filter(r=>!firstIds.has(r.id)&&result.reviews.length&&BigInt(r.id)<BigInt(result.reviews[result.reviews.length-1].id));
     return older.length?{reviews:[...result.reviews,...older],next:previous.next}:result;
   })}).catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[url,retry,count,shop]);
 async function more(){
   if(!page?.next||busy)return;
   setBusy(true);setError('');
   try{
     const next=await api<Page>(url+(shop?'&':'?')+'before='+page.next);
     setPage({reviews:[...page.reviews,...next.reviews],next:next.next});
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 if(!shop&&!page?.reviews.length&&!error)return null;
 return <section id={shop?undefined:'ulasan'} className={shop?'explore-info reviews shop-reviews':'explore-info reviews'}><h2>{shop?'Ulasan toko':'Ulasan pelanggan'}</h2>
   {shop&&rating&&<p>{ratingText(rating)}</p>}
   {!page&&!error&&<p role="status">Memuat ulasan…</p>}
   {page&&!page.reviews.length&&<p className="review-empty">Belum ada ulasan untuk toko ini.</p>}
   {Boolean(page?.reviews.length)&&<div ref={track} className={shop?'shop-review-grid':'review-track'} tabIndex={shop?undefined:0} aria-label={shop?undefined:'Daftar ulasan pelanggan'}>{page?.reviews.map(r=><blockquote key={r.id}>
     <strong>{r.author}</strong><span aria-label={r.rating+' dari 5 bintang'}>{stars(r.rating)}</span>
     {r.comment&&<p>{r.comment}</p>}
     <p className="review-meta"><small>{!shop&&<><a href={'#toko/'+r.shopId}>{r.shop}</a> · {r.area}<br/></>}{r.services.join(', ')} · {day.format(new Date(r.created_at))}{r.demo&&' · Ulasan demo'}</small></p>
   </blockquote>)}</div>}
   {!shop&&page&&page.reviews.length>1&&<nav className="review-controls" aria-label="Geser ulasan"><button onClick={()=>slide(-1)} aria-label="Ulasan sebelumnya">←</button><button onClick={()=>slide(1)} aria-label="Ulasan selanjutnya">→</button></nav>}
   {error&&<p role="alert">{error} {!page&&<button onClick={()=>setRetry(n=>n+1)}>Coba lagi</button>}</p>}
   {page?.next&&<button disabled={busy} onClick={more}>Lihat ulasan berikutnya</button>}
 </section>;
}

export function OrderReview({id,review,onSaved}:{id:string;review?:Feedback;onSaved:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState<Feedback>();
 const [rating,setRating]=useState(0);
 const current=review??saved;
 if(current)return <p className="customer-review"><strong>Ulasanmu · {stars(current.rating)}</strong>{current.comment&&<><br/>{current.comment}</>}</p>;
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const form=new FormData(e.currentTarget);
   setBusy(true);setError('');
   try{
     setSaved(await api<Feedback>('/api/orders/'+encodeURIComponent(id)+'/review','POST',{rating:Number(form.get('rating')),comment:form.get('comment')}));
     try{localStorage.setItem('jinja-review-updated',String(Date.now()))}catch{/* Polling remains available. */}
     window.dispatchEvent(new Event('jinja-review-updated'));
     await onSaved();
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <section className="customer-review"><form onSubmit={submit}>
   <fieldset className="review-stars"><legend>Nilai layanan</legend>
     {[1,2,3,4,5].map(n=><label key={n}>
       <input type="radio" name="rating" value={n} aria-label={n+' bintang'} checked={rating===n} onChange={()=>setRating(n)}/>
       <span aria-hidden="true" data-filled={n<=rating}>{n<=rating?'★':'☆'}</span>
     </label>)}
   </fieldset>
   {rating>0&&<><label>Komentar<textarea name="comment" maxLength={500}/></label>
   <button disabled={busy}>Kirim ulasan</button></>}{error&&<p role="alert">{error}</p>}
 </form></section>;
}
