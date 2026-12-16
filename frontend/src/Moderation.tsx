import {useEffect,useState} from 'react';
import {api,errorText} from './api';

type Review={id:string;order_id:string;rating:number;comment:string;shop:string;demo:boolean;created_at:string;hidden:boolean;version:number;reason:string|null};
type Page={reviews:Review[];next:string|null};

export function Moderation(){
 const [visibility,setVisibility]=useState('all');
 const [history,setHistory]=useState<string[]>([]);
 const [page,setPage]=useState<Page|null>(null);
 const [error,setError]=useState(''),[notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false),[revision,refresh]=useState(0);
 const cursor=history.at(-1);
 useEffect(()=>{
   let active=true;
   setPage(null);setError('');
   api<Page>('/api/moderation?visibility='+visibility+(cursor?'&before='+cursor:''))
     .then(data=>{if(active)setPage(data)})
     .catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[visibility,cursor,revision]);

 async function change(review:Review,reason:string){
   if(busy)return;
   setBusy(true);setError('');setNotice('');
   try{
     await api('/api/moderation/'+review.id,'PATCH',{hidden:!review.hidden,version:review.version,reason});
     setNotice('Ulasan #'+review.id+(review.hidden?' dipulihkan.':' disembunyikan.'));
     window.dispatchEvent(new Event('jinja-review-updated'));
     if(visibility!=='all'&&page?.reviews.length===1&&!page.next)setHistory(history.slice(0,-1));
     refresh(n=>n+1);
   }catch(e){setError(errorText(e))}
   finally{setBusy(false)}
 }

 return <section className="moderation" aria-labelledby="moderation-heading">
   <h2 id="moderation-heading">Moderasi ulasan</h2>
   <p>Ulasan tersembunyi tidak tampil di halaman publik dan tidak dihitung dalam rating toko. Teks asli tetap tersimpan.</p>
   <div className="staff-row">
     <label>Tampilan ulasan
       <select disabled={busy} value={visibility} onChange={e=>{setVisibility(e.target.value);setHistory([]);setNotice('')}}>
         <option value="all">Semua</option><option value="visible">Ditampilkan</option><option value="hidden">Disembunyikan</option>
       </select>
     </label>
     <button disabled={busy} onClick={()=>refresh(n=>n+1)}>Muat ulang</button>
   </div>
   {notice&&<p role="status">{notice}</p>}
   {error&&<p role="alert">{error}</p>}
   {!page&&!error&&<p role="status">Memuat ulasan…</p>}
   {page?.reviews.length===0&&<p>Belum ada ulasan untuk pilihan ini.</p>}
   {!!page?.reviews.length&&<div className="moderation-list scroll-panel" role="region" aria-label="Daftar ulasan" tabIndex={0}>
   {page.reviews.map(review=><article className="staff-card" key={review.id} style={{overflowWrap:'anywhere'}}>
     <h3>{review.shop} · {review.rating}/5</h3>
     <small>Ulasan #{review.id} · Pesanan {review.order_id} · {new Date(review.created_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</small>
     <p>{review.comment||'Tanpa komentar'}</p>
     <strong>{review.hidden?'Disembunyikan':'Ditampilkan'}</strong>
     {review.reason&&<p>Alasan terakhir · {review.reason}</p>}
     <details><summary>{review.hidden?'Pulihkan ulasan':'Sembunyikan ulasan'} #{review.id}</summary>
       <form onSubmit={event=>{event.preventDefault();void change(review,String(new FormData(event.currentTarget).get('reason')));}}>
         <label>Alasan moderasi #{review.id}
           <textarea name="reason" required maxLength={300} rows={2} disabled={busy}/>
         </label>
         <button disabled={busy}>{review.hidden?'Konfirmasi pemulihan':'Konfirmasi sembunyikan'}</button>
       </form>
     </details>
   </article>)}
   </div>}
   {page&&(page.next||cursor)&&<nav className="staff-row" aria-label="Halaman moderasi">
     <button disabled={!cursor||busy} onClick={()=>setHistory(history.slice(0,-1))}>Sebelumnya</button>
     <span>Halaman {history.length+1}</span>
     <button disabled={!page.next||busy} onClick={()=>page.next&&setHistory([...history,page.next])}>Selanjutnya</button>
   </nav>}
 </section>;
}
