import {ClipboardCheck,MapPin,ShoppingBag,Store} from 'lucide-react';
import './laundry-art.css';

function Face(){return <g fill="#193c43" stroke="none"><circle cx="43" cy="58" r="2.2"/><circle cx="57" cy="58" r="2.2"/><path d="M46 61q4 7 8 0" fill="none" stroke="#193c43" strokeWidth="2"/></g>}
export function LaundryArt({name}:{name:string}){
 const kind=/setrika/i.test(name)?'iron':/selimut|sprei/i.test(name)?'quilt':/lipat|kiloan/i.test(name)?'towels':/satuan/i.test(name)?'shirt':'basket';
 return <span className={'laundry-medal '+kind} aria-hidden="true"><svg viewBox="0 0 100 100" fill="none"><ellipse cx="50" cy="78" rx="32" ry="5" fill="#173d4320"/><g stroke="#193c43" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
 {kind==='basket'?<><path fill="#a992e9" d="M24 47q-6-14 6-15l9 3q-2-18 10-16l10 12q11-9 19 4l-5 14z"/><path fill="#ffcd60" d="M19 44h62l-8 30q-20 8-46 0z"/><rect x="16" y="40" width="68" height="9" rx="4" fill="#fff1b6"/><path d="m30 55 3 13m36-13-3 13"/></>:kind==='iron'?<><path d="M28 53q15-25 35-24l5 22" fill="#dba3ee"/><path d="M41 46q8-11 16-11l2 9" fill="#ffecc5"/><path d="M13 66q18-27 54-25l12 20 2 8H17z" fill="#fd9a83"/><path d="M14 68h68v6H15z" fill="#eff9ef"/><path d="M79 59q14 2 9-15"/></>:kind==='shirt'?<path d="m36 26-21 12 8 17 11-5-1 24q16 5 34 0l-1-24 11 5 8-17-21-12q-12 13-28 0z" fill="#da9ac3"/>:kind==='quilt'?<><path d="M24 28q16-6 43-1l10 10v38q-27 4-53 0z" fill="#94d9cc"/><path d="M28 39h35v28H28z" fill="#fde38b"/><path d="m59 27 2 12 15-2" fill="#a88fd9"/><path d="M31 72h35" strokeDasharray="3 4"/></>:<>{[0,1,2].map((v)=><g key={v} transform={'translate('+[0,3,-2][v]+' '+(v*13)+')'}><rect x="23" y="29" width="55" height="18" rx="8" fill={['#c39ce7','#82d9cd','#ffc875'][v]}/><path d="M28 35h9m30 7h6" opacity=".65"/></g>)}</>}
 <Face/><path d="m80 17 1.5 5 5 1.5-5 1.5L80 30l-1.5-5-5-1.5 5-1.5z" fill="white" strokeWidth="1.5"/></g></svg></span>
}
export function OrderGuide(){
 const steps=[{Icon:MapPin,title:'Temukan toko'},{Icon:ShoppingBag,title:'Pilih layanan'},{Icon:ClipboardCheck,title:'Konfirmasi pesanan'},{Icon:Store,title:'Bawa cucian ke toko'}];
 return <section className="order-guide"><div><h2>Cara pesan di Jinja</h2><ol>{steps.map(({Icon,title})=><li key={title}><Icon aria-hidden="true"/>{title}</li>)}</ol></div><figure aria-hidden="true"><div className="guide-sun"/><div className="guide-phone"><i/><MapPin/><b/><b/></div><div className="guide-store"><Store/></div><span className="guide-basket"><LaundryArt name="Keranjang"/></span></figure></section>
}
