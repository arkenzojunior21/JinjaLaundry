import {useEffect,useState,type FormEvent} from 'react';
import {api,errorText} from './api';

type Feedback={rating:number;comment:string};
type Published=Feedback&{id:string;author:string;shopId:string;shop:string;area:string;services:string[];demo:boolean;created_at:string};
type Page={reviews:Published[];next:string|null};
const day=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'});
function stars(rating:number){return '★'.repeat(rating)+'☆'.repeat(5-rating)}

export function ReviewList({shop}:{shop?:string}){
 const [page,setPage]=useState<Page|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const url='/api/reviews'+(shop?'?shop='+encodeURIComponent(shop):'');
 useEffect(()=>{
   let active=true;
   setPage(null);setError('');
   api<Page>(url).then(result=>{if(active)setPage(result)}).catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[url,retry]);
 async function more(){
   if(!page?.next||busy)return;
   setBusy(true);setError('');
   try{
     const next=await api<Page>(url+'&before='+page.next);
     setPage({reviews:[...page.reviews,...next.reviews],next:next.next});
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 if(!shop&&!page?.reviews.length&&!error)return null;
 return <section id={shop?undefined:'ulasan'} className="explore-info reviews"><h2>{shop?'Ulasan toko':'Ulasan pelanggan'}</h2>
   {!page&&!error&&<p role="status">Memuat ulasan…</p>}
   {page&&!page.reviews.length&&<p>Belum ada ulasan.</p>}
   <div>{page?.reviews.map(r=><blockquote key={r.id}>
     <strong>{r.author}</strong> · <span aria-label={r.rating+' dari 5 bintang'}>{stars(r.rating)}</span>
     {r.comment&&<p>{r.comment}</p>}
     <p><small>{!shop&&<><a href={'#toko/'+r.shopId}>{r.shop}</a> · {r.area}<br/></>}{r.services.join(', ')} · {day.format(new Date(r.created_at))}{r.demo&&' · Ulasan demo'}</small></p>
   </blockquote>)}</div>
   {error&&<p role="alert">{error} {!page&&<button onClick={()=>setRetry(n=>n+1)}>Coba lagi</button>}</p>}
   {page?.next&&<button disabled={busy} onClick={more}>Lihat ulasan berikutnya</button>}
 </section>;
}

export function OrderReview({id,review,onSaved}:{id:string;review?:Feedback;onSaved:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState<Feedback>();
 const current=review??saved;
 if(current)return <p><strong>Ulasanmu · {stars(current.rating)}</strong>{current.comment&&<><br/>{current.comment}</>}</p>;
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const form=new FormData(e.currentTarget);
   setBusy(true);setError('');
   try{
     setSaved(await api<Feedback>('/api/orders/'+encodeURIComponent(id)+'/review','POST',{rating:Number(form.get('rating')),comment:form.get('comment')}));
     await onSaved();
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 return <details><summary>Beri ulasan</summary><form onSubmit={submit}>
   <label>Nilai layanan <select required name="rating" defaultValue=""><option value="" disabled>Pilih bintang</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} bintang</option>)}</select></label>
   <label>Komentar (opsional)<textarea name="comment" maxLength={500}/></label>
   <button disabled={busy}>Kirim ulasan</button>{error&&<p role="alert">{error}</p>}
 </form></details>;
}
