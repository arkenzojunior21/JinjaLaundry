import {Shirt,Layers,ReceiptText,MapPin,Clock3} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,rupiah,type Shop,type User} from './api';

export const emptyReservation=()=>({store:'',amounts:{} as Record<string,number>,contact:'',phone:'',note:'',valuable:'',bleeds:'',bag:'',other:'',step:1,requestId:crypto.randomUUID()});
type Draft=ReturnType<typeof emptyReservation>;
type Props={demoMode:boolean;storefront?:boolean;shops:Shop[];user:User|null;login:()=>void;draft:Draft;update:(draft:Draft)=>void};
export function Reservation({demoMode,storefront,shops,user,login,draft,update}:Props){
 const [expanded,expand]=useState(false),[category,setCategory]=useState('kg'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(expanded)dialog.current?.showModal()},[expanded]);
 const stores=shops.filter(s=>s.active);
 const shop=stores.find(s=>s.id===draft.store)||stores[0];
 const services=shop?.services.filter(s=>s.available)||[];
 const cart=services.filter(s=>draft.amounts[s.id]>0);
 const total=cart.reduce((sum,s)=>sum+Math.round(s.price*draft.amounts[s.id]),0);
 const acceptsPayment=!!shop&&(!!shop.accounts?.length||!!shop.qris||!!shop.automaticQris||(demoMode&&/^[1-8]$/.test(shop.id)));
 function edit(patch:Partial<Draft>){update({...draft,...patch,requestId:crypto.randomUUID()});setError('')}
 async function advance(){
   if(!acceptsPayment){setError('Pilih toko yang sudah menyediakan pembayaran.');return}
   if(!shop||!cart.length){setError('Tambahkan layanan ke keranjang.');return}
   if(!user){login();return}
   if(user.role!=='customer'){setError('Gunakan akun pelanggan untuk memesan.');return}
   if(draft.step<3){edit({step:draft.step+1,contact:draft.contact||user.name});return}
   setBusy(true);
   const instructions=[draft.valuable&&'Barang berharga: '+draft.valuable,draft.bleeds&&'Luntur: '+draft.bleeds,draft.bag&&'Tas kembali: '+draft.bag,draft.other,draft.note].filter(Boolean).join(' · ');
   try{
     const order=await api<{id:string}>('/api/orders','POST',{shopId:shop.id,items:cart.map(s=>({serviceId:s.id,quantity:draft.amounts[s.id]})),expectedTotal:total,requestId:draft.requestId,reservation:{contact:draft.contact,phone:draft.phone,note:instructions}});
     update(emptyReservation());location.hash='nota/'+order.id;
   }catch(e){setError(errorText(e))}finally{setBusy(false)}
 }
 const form=<form className="booking-form" onSubmit={e=>{e.preventDefault();void advance()}}>
   <p className="booking-notice">Serahkan cucian langsung di toko. Tarif kiloan mengikuti berat aktual.</p>
   <ol className="booking-steps">{['Detail cucian','Identitas','Cek dan kirim'].map((s,i)=><li key={s} aria-current={draft.step===i+1?'step':undefined}><span aria-hidden="true">{i+1}</span>{s}</li>)}</ol>

   {draft.step===1&&<>
     {!storefront&&<label>Toko mitra<select value={shop?.id||''} required onChange={e=>edit({store:e.target.value,amounts:{}})}>{stores.map(s=><option key={s.id} value={s.id}>{s.name} · {s.area}</option>)}</select></label>}

     <fieldset><legend>Pilih jenis layanan</legend>{[['kg','Kiloan'],['pcs','Satuan']].map(([v,label])=><button key={v} type="button" aria-pressed={category===v} onClick={()=>setCategory(v)}>{label}</button>)}
       {services.filter(s=>s.unit===category).map(s=><label className="booking-service" key={s.id}><span className="service-art">{s.unit==='kg'?<Shirt/>:<Layers/>}</span><span><b>{s.name}</b><small>{rupiah(s.price)}/{s.unit} · {s.eta}</small></span><input aria-label={'Jumlah '+s.name} type="number" min="0" max="999" step={s.unit==='kg'?'0.01':'1'} value={draft.amounts[s.id]||''} placeholder="0" onChange={e=>edit({store:shop.id,amounts:{...draft.amounts,[s.id]:Number(e.target.value)}})}/></label>)}
     </fieldset>
     <section className="booking-cart"><strong className="cart-title"><ReceiptText size={20}/> Keranjang cucian</strong>{cart.length?cart.map(s=><p key={s.id}>{s.name} · {draft.amounts[s.id]} {s.unit}</p>):<p>Keranjang kosong. Pilih layanan dan isi jumlahnya.</p>}{cart.length>0&&<strong>Estimasi total {rupiah(total)}</strong>}</section>
     <div className="booking-fields">{([['valuable','Ada barang berharga?'],['bleeds','Ada yang luntur?'],['bag','Tas cucian kembali?']] as const).map(([k,label])=><label key={k}>{label}<select value={draft[k]} onChange={e=>edit({[k]:e.target.value})}><option value="">Pilih</option><option>Ya</option><option>Tidak</option></select></label>)}
     <label>Item lain<input value={draft.other} maxLength={80} onChange={e=>edit({other:e.target.value})}/></label></div>
     <label>Catatan (opsional)<textarea maxLength={300} placeholder="Misalnya, tanpa parfum" value={draft.note} onChange={e=>edit({note:e.target.value})}/></label>
   </>}
   {draft.step===2&&<><label>Nama pemesan<input required maxLength={80} value={draft.contact} onChange={e=>edit({contact:e.target.value})}/></label><label>Nomor telepon<input required type="tel" pattern="[+]?[0-9]{8,18}" placeholder="08…" maxLength={24} value={draft.phone} onChange={e=>edit({phone:e.target.value})}/></label></>}
   {draft.step===3&&<section className="booking-cart"><h3>{shop?.name}</h3><p>{draft.contact} · {draft.phone}</p>{cart.map(s=><p key={s.id}>{s.name} · {draft.amounts[s.id]} {s.unit}</p>)}<div className="pay-summary"><span>Bayar sekarang</span><strong>{rupiah(total)}</strong></div>
     {cart.map(s=><small key={s.id}>{s.name} · estimasi pengerjaan {s.eta}<br/></small>)}
     {cart.some(s=>s.unit==='kg')&&<p>Jika berat aktual mengubah harga, kamu akan diminta menyetujui total baru. Selisih diselesaikan di toko.</p>}<p>{[draft.other,draft.note].filter(Boolean).join(' · ')}</p></section>}
   {shop&&!acceptsPayment&&<p className="booking-notice" role="status">Toko ini belum menyediakan pembayaran. <a href="#toko-jinja">Cari toko lain</a></p>}
   {error&&<p role="alert">{error}</p>}
   <div className="booking-actions">{draft.step>1&&<button type="button" disabled={busy} onClick={()=>edit({step:draft.step-1})}>Kembali</button>}<button disabled={busy||!acceptsPayment} className="jp-button">{['Lanjut ke identitas','Periksa pesanan','Konfirmasi reservasi'][draft.step-1]}</button></div>
 </form>;
 return <section className={storefront?"booking-section shop-booking":"booking-section"}><div>{storefront?<><a className="booking-back" href="#toko-jinja">← Jelajahi toko</a><h1>{shop?.name}</h1><div className="shop-meta"><span><MapPin/>{shop?.address}</span><span><Clock3/>{shop?.hours}</span></div></>:<><h2>Reservasi laundry</h2><p>Pilih mitra, isi detail cucian, lalu periksa pesananmu.</p></>}<div className="booking-picture"><img className="booking-photo" src={storefront && shop?.photo ? shop.photo : "/images/laundry-handover.webp"} alt={storefront && shop?.photo ? shop.name : "Serah terima tas cucian di meja layanan laundry"} loading="lazy"/></div></div>
 <div className="booking-sheet"><div className="booking-heading"><h2>Buat pesanan</h2><button type="button" className="booking-expand" onClick={()=>expand(true)}>Perbesar formulir ↗</button></div>{!expanded&&form}</div>
 {expanded&&<dialog ref={dialog} className="booking-dialog" aria-label="Form reservasi" onClose={()=>expand(false)}><header><strong>Form reservasi</strong><button type="button" aria-label="Tutup formulir" onClick={()=>dialog.current?.close()}>×</button></header>{form}</dialog>}</section>
}
