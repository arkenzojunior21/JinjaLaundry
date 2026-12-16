import {ShopProfile} from './ShopProfile';
import catalog from '../../shared/catalog.json';
// Alur latihan. Ubah jumlah di formulir, ikuti cart dan total, lalu buka advance untuk melihat kapan data dikirim.
import {confirmAction} from './confirmAction';
import {ReviewList} from './Reviews';
import {motionPaused} from './motion';
import {VisitTime} from './ScheduleFields';
import {ServiceIcon,serviceUnit} from './ServiceIcon';
import {PickupMap,type Pin} from './PickupMap';
import {Maximize2,ReceiptText,MapPin,Clock3} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {api,errorText,rupiah,type Order,type Shop,type User} from './api';

// Kunci acak membedakan pesanan baru dari pengiriman ulang permintaan yang belum mendapat respons.
const requestKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
// Nilai awal seluruh formulir. amounts memasangkan id layanan dengan jumlah yang dipilih.
export const emptyReservation=()=>({voucher:false,method:'',area:'',address:'',pin:null as Pin|null,saveAddress:false,defaultAddress:false,pickupAt:'',store:'',amounts:{} as Record<string,number>,contact:'',phone:'',note:'',valuable:'',bleeds:'',bag:'',other:'',fragrance:'',packaging:'',step:1,requestId:requestKey()});
type SavedAddress={address:string;area:string;pin:Pin|null;preferred:boolean};
type Draft=ReturnType<typeof emptyReservation>;
const preferences=[
  ['fragrance','Pewangi',['Tanpa pewangi','Aroma lembut']],
  ['packaging','Kemasan',['Gunakan tas saya','Pisahkan per jenis']]
] as const;

export function repeatReservation(shop:Shop,order:Order & {reservation?:{note?:string}}):Draft{
 const draft=emptyReservation();
 draft.store=shop.id;
 draft.method='dropoff';
 for(const item of order.items){
   if(shop.services.some(s=>s.available&&s.id===item.serviceId&&s.unit===item.unit))draft.amounts[item.serviceId]=item.quantity;
 }
 const delivery=order.delivery;
 if(delivery&&shop.delivery?.area.split(/[,;]/).some(a=>a.trim()===delivery.area)){
   draft.method='pickup';
   draft.area=delivery.area;
   draft.address=delivery.address;
   draft.pin=delivery.pin??null;
 }
 const notes=order.reservation?.note?.split(' · ');
 for(const [key,label,options] of preferences){
   draft[key]=options.find(option=>notes?.includes(label+': '+option))??'';
 }
 return draft;
}
type Props={demoMode:boolean;storefront?:boolean;shops:Shop[];user:User|null;login:()=>void;draft:Draft;update:(draft:Draft)=>void};
type ProductionEstimate={machines:number;available:number;queue:number;readyAt:string|null;reason?:string};
function QueueEstimate({store,services,pickupAt}:{store:string;services:string;pickupAt:string}){
 const [estimate,setEstimate]=useState<ProductionEstimate>();
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
   let active=true;
   const params=new URLSearchParams({services});
   if(pickupAt)params.set('pickupAt',pickupAt+'+07:00');
   setFailed(false);setEstimate(undefined);
   const timer=window.setTimeout(()=>{
     api<ProductionEstimate>('/api/shops/'+encodeURIComponent(store)+'/estimate?'+params)
       .then(data=>{if(active)setEstimate(data)})
       .catch(()=>{if(active)setFailed(true)});
   },200);
   return ()=>{active=false;window.clearTimeout(timer)};
 },[store,services,pickupAt,retry]);
 if(failed)return <p>Estimasi belum tersedia. <button type="button" onClick={()=>setRetry(n=>n+1)}>Coba lagi</button></p>;
 if(!estimate)return <p role="status">Memeriksa antrean toko…</p>;
 const date=estimate.readyAt&&new Date(estimate.readyAt).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'});
 return <p role="status">
   <strong>{date?'Perkiraan selesai di toko · '+date+' WIB':'Waktu selesai perlu dikonfirmasi toko'}</strong><br/>
   <small>{estimate.queue} pesanan dalam antrean dan proses · {estimate.machines?estimate.available+' dari '+estimate.machines+' mesin berstatus tersedia':'Kapasitas mesin belum dicatat'}.
   {date&&(pickupAt?' Perhitungan dimulai saat usulan jemput, tanpa waktu perjalanan.':' Perhitungan mengasumsikan cucian diterima sekarang.')}
   {date&&' Target dapat berubah setelah penerimaan.'}</small>
 </p>;
}

function catalogOrder(name:string) {
  const index=catalog.findIndex(item=>item.name===name);
  return index<0?catalog.length:index;
}

export function Reservation({demoMode,storefront,shops,user,login,draft,update}:Props){
 // State lokal mengatur tampilan dan status pengiriman. Isian pesanan sebenarnya diterima melalui props draft.
 const [expanded,expand]=useState(false),[category,setCategory]=useState('kg'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const sheet=useRef<HTMLDivElement>(null);
 const [addresses,setAddresses]=useState<SavedAddress[]>([]);
 const [savedContact,setSavedContact]=useState<{id:string;phone:string}>();
 useEffect(()=>{
   if(draft.step!==2||user?.role!=='customer')return;
   let active=true;
   setSavedContact(undefined);
   api<{phone:string}>('/api/profile?fields=contact').then(({phone})=>{
     const normalized=phone.replace(/[ ()-]/g,'');
     if(active&&/^[+]?\d{8,18}$/.test(normalized))setSavedContact({id:user.id,phone:normalized});
   }).catch(()=>{}); // Kontak manual tetap tersedia jika profil gagal dimuat.
   return ()=>{active=false};
 },[draft.step,user?.id,user?.role]);
 const [mapOpen,setMapOpen]=useState(false);
 // Abaikan respons alamat yang terlambat bila akun atau langkah sudah berganti.
 useEffect(()=>{
   let active=true;
   setAddresses([]);
   if(user?.role==='customer')api<SavedAddress[]>('/api/addresses').then(list=>{if(active)setAddresses(list)}).catch(e=>{if(active)setError(errorText(e))});
   return ()=>{active=false};
 },[user?.id,user?.role,draft.step]);
 const steps=useRef<HTMLOListElement>(null);
 const previousStep=useRef(draft.step);
 // Fokus kembali ke indikator langkah di HP agar pengguna membaca bagian baru dari awal.
 useEffect(()=>{
   if(previousStep.current!==draft.step && window.matchMedia("(max-width:720px)").matches){
     steps.current?.focus({preventScroll:true});steps.current?.scrollIntoView({block:"start",behavior:motionPaused()?"instant":"smooth"});
   }
   previousStep.current=draft.step;
 },[draft.step]);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(expanded)dialog.current?.showModal()},[expanded]);
 const closing=useRef(false);
 // Tunggu animasi penutupan selesai dan cegah dua proses tutup berjalan bersamaan.
 async function dismissDialog(){
   const panel=dialog.current;
   if(!panel||closing.current)return;
   closing.current=true;
   if(!motionPaused()){
     const leave=panel.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(8px)'}],{duration:145,easing:'ease-in'});
     await leave.finished.catch(()=>{});
   }
   panel.close();
   closing.current=false;
 }
 // Mulai dengan toko aktif. Saat jemput dipilih, saring lagi menurut cakupan area.
 const activeStores=shops.filter(s=>s.active);
 const pickup=draft.method==='pickup';
 const methodChosen=!!draft.method||!!storefront;
 const coverage=(s:Shop)=>(s.delivery?.area||'').split(/[,;]/).map(area=>area.trim()).filter(Boolean);
 const areas=[...new Set(activeStores.flatMap(coverage))].sort((a,b)=>a.localeCompare(b,'id'));
 const stores=activeStores.filter(s=>!pickup || (s.delivery && (storefront||coverage(s).includes(draft.area))));
 const shop=stores.find(s=>s.id===draft.store)||(!draft.store?stores[0]:undefined);
 // Batasi keranjang ke layanan yang masih tersedia pada toko terpilih.
 const services=(shop?.services || []).filter(s=>s.available).sort((a,b)=>catalogOrder(a.name)-catalogOrder(b.name));
 const cart=services.filter(s=>draft.amounts[s.id]>0);
 // Contoh 2 kg × Rp7.000 ditambah ongkir Rp10.000 menghasilkan estimasi Rp24.000.
 const fee=pickup?(shop?.delivery?.fee??0):0;
 const promo=demoMode&&draft.voucher;
 const price=(n:number)=>promo?Math.max(1,Math.round(n*0.9)):n;
 const laundry=cart.reduce((sum,s)=>sum+Math.round(price(s.price)*draft.amounts[s.id]),0);
 const total=laundry+fee;
 const acceptsPayment=!!shop?.automaticQris;
 // Langkah identitas juga dicapai setelah login. Gangguan statistik tidak menghalangi pesanan.
 useEffect(()=>{
   if(user?.role==='customer'&&draft.step===2&&cart.length&&acceptsPayment&&total>0&&total<=20000000)
     void api('/api/checkout-start','POST',{}).catch(()=>{});
 },[user?.id,user?.role,draft.step,cart.length,acceptsPayment,total]);
 const instructions=[...preferences.map(([key,label])=>draft[key]&&label+': '+draft[key]),
   draft.valuable&&'Barang berharga: '+draft.valuable,draft.bleeds&&'Luntur: '+draft.bleeds,
   draft.bag&&'Tas kembali: '+draft.bag,draft.other,draft.note].filter(Boolean).join(' · ');
 // Spread mempertahankan isian lama, lalu patch mengganti bidang yang diedit. Data baru mendapat kunci baru.
 function edit(patch:Partial<Draft>){update({...draft,...patch,requestId:requestKey()});setError('')}
 // Handler ini juga dipakai tombol Lanjut. Hanya langkah terakhir yang boleh membuat pesanan.
 async function advance(){
   if(!methodChosen||!acceptsPayment){setError('Pilih toko yang sudah menyediakan pembayaran.');return}
   if(cart.length&&(total<1||total>20000000)){setError('Total pembayaran simulasi harus Rp1 sampai Rp20.000.000.');return}
   if(!shop||!cart.length){setError('Tambahkan layanan ke keranjang.');return}
   if(instructions.length>500){edit({step:1});setError('Ringkas catatan dan instruksi khusus hingga 500 karakter.');return}
   // Waktu dari input lokal diberi zona WIB sebelum dibandingkan dengan waktu sekarang.
   if(pickup && (!draft.address.trim() || !(Date.parse(draft.pickupAt+"+07:00")>Date.now()))){edit({step:1});setError("Periksa alamat dan pilih jadwal jemput yang akan datang.");return}
   // Simpan langkah tujuan sebelum membuka login supaya pelanggan dapat melanjutkan form.
   if(!user){edit({step:2});login();return}
   if(user.role!=='customer'){setError('Gunakan akun pelanggan untuk memesan.');return}
   if(draft.step<3){edit({step:draft.step+1,contact:draft.contact||user.name});return}
   setBusy(true);
   try{
     // Kirim id layanan dan jumlahnya. expectedTotal dipakai sebagai pembanding saat backend menghitung ulang.
     const order=await api<{id:string}>('/api/orders','POST',{shopId:shop.id,items:cart.map(s=>({serviceId:s.id,quantity:draft.amounts[s.id]})),method:pickup?'pickup':'dropoff',address:pickup?draft.address:undefined,pin:pickup?draft.pin:undefined,area:draft.area,saveAddress:draft.saveAddress,defaultAddress:draft.defaultAddress,pickupAt:pickup?draft.pickupAt+'+07:00':undefined,expectedTotal:total,voucher:promo?'JINJA10':undefined,requestId:draft.requestId,reservation:{contact:draft.contact,phone:draft.phone,note:instructions}});
     // Reset hanya setelah sukses. Jika API gagal, isian tetap tersedia dan finally membuka tombol kembali.
     update(emptyReservation());location.hash='nota/'+order.id;
   }catch(e){
     const message=errorText(e);
     if(pickup&&/Slot kurir penuh|Toko tutup|Pilih jadwal/.test(message))edit({step:1});
     setError(message);
   }finally{setBusy(false)}
 }
 // Pastikan perubahan cara serah terima tidak diam-diam menghilangkan isi keranjang.
 async function selectMethod(method:string){
   const sameShop=shop && (method==='dropoff'||(shop.delivery && (storefront||coverage(shop).includes(draft.area))));
   const main=method==='pickup'&&!draft.address&&addresses.find(a=>a.preferred&&(storefront?shop&&coverage(shop).includes(a.area):areas.includes(a.area)));
   const keep=sameShop&&(!main||coverage(shop).includes(main.area));
   if(!keep&&cart.length&&!await confirmAction('Ganti cara penyerahan?', 'Toko saat ini tidak tersedia untuk pilihan ini. Keranjang akan dikosongkan.', 'Ya, ganti'))return;
   edit({method,store:keep?shop.id:'',amounts:keep?draft.amounts:{},...(main?{address:main.address,pin:main.pin,area:main.area}:{})});
 }
 const staff=!!user && user.role!=='customer';
 // Bagian JSX. Cari teks tombol di bawah untuk menelusuri event onClick atau onSubmit yang menjalankan fungsi di atas.
 const form=<form className="booking-form" onSubmit={e=>{e.preventDefault();void advance()}}>
   {staff&&<p className="booking-notice">Pemesanan menggunakan akun pelanggan. Anda sedang memakai akun {user?.role==='admin'?'admin':'mitra'}. <a href="#ruang">Buka dashboard</a></p>}
   <ol className="booking-steps" ref={steps} tabIndex={-1} aria-label={`Langkah ${draft.step} dari 3`}>{['Detail cucian','Identitas','Cek dan kirim'].map((s,i)=><li key={s} aria-current={draft.step===i+1?'step':undefined}><span aria-hidden="true">{i+1}</span>{s}</li>)}</ol>

   {/* Langkah 1 memilih cara penyerahan. Pilihan ini menentukan apakah alamat dan jadwal wajib muncul. */}
   {draft.step===1&&<><div className="booking-columns"><div className="booking-group">
     <fieldset><legend>Cuciannya mau dijemput atau kamu antar sendiri?</legend>
       <div className="handoff-choices"><button type="button" aria-pressed={methodChosen&&!pickup} onClick={()=>selectMethod('dropoff')}>Saya antar ke toko</button>
       {(!storefront||activeStores[0]?.delivery)&&<button type="button" aria-pressed={pickup} onClick={()=>selectMethod('pickup')}>Jemput &amp; antar oleh toko</button>}</div>
       {pickup&&!storefront&&<label>Area penjemputan<select value={draft.area} onChange={async e=>{
         const area=e.target.value;
         if((cart.length||draft.address||draft.pin)&&!await confirmAction('Ganti area?', 'Keranjang, alamat, dan titik penjemputan di formulir ini akan dikosongkan.', 'Ya, ganti area'))return;
         edit({area,store:'',amounts:{},address:'',pin:null,pickupAt:'',saveAddress:false,defaultAddress:false});
       }}><option value="">Pilih area</option>{areas.map(area=><option key={area}>{area}</option>)}</select></label>}
       {pickup&&!storefront&&<small className="delivery-hint">{areas.length?'Area belum tercantum? Pilih antar sendiri untuk melihat toko lainnya.':'Belum ada toko yang menawarkan antar-jemput.'}</small>}
       {!storefront&&methodChosen&&stores.length>0&&<label>Toko mitra<select value={shop?.id||''} required onChange={async e=>{const store=e.target.value;if(!cart.length||await confirmAction('Ganti toko?', 'Isi keranjang saat ini akan dikosongkan.', 'Ya, ganti toko'))edit({store,amounts:{}})}}>{!shop&&<option value="">Pilih toko</option>}{stores.map(s=>{
         const prices=s.services.filter(item=>item.available&&item.unit==='kg').map(item=>item.price);
         return <option key={s.id} value={s.id}>{s.name} · {pickup?'Ongkir '+rupiah(s.delivery!.fee)+' pulang-pergi':s.area+(prices.length?' · mulai '+rupiah(Math.min(...prices))+'/kg':'')}</option>
       })}</select></label>}
       {shop&&methodChosen&&<small className="delivery-hint">{pickup?'Area '+shop.delivery!.area+' · Ongkir pulang-pergi '+rupiah(fee):shop.address?'Serahkan cucian di '+shop.address+'.':'Serahkan cucian ke toko pilihan Anda.'}</small>}
       {pickup && shop && addresses.some(a=>coverage(shop).includes(a.area))&&<label>Alamat tersimpan<select value="" onChange={e=>{const a=addresses[Number(e.target.value)];if(a)edit({address:a.address,pin:a.pin,area:a.area})}}><option value="">Pilih alamat tersimpan</option>{addresses.map((a,i)=>coverage(shop).includes(a.area)&&<option key={i} value={i}>{a.address}{a.preferred?' · Utama':''}</option>)}</select></label>}
       {pickup && storefront && shop && coverage(shop).length>1 && <label>Area penjemputan<select required value={draft.area} onChange={e=>edit({area:e.target.value,address:'',pin:null})}><option value="">Pilih area</option>{coverage(shop).map(area=><option key={area}>{area}</option>)}</select></label>}
       {pickup && shop && <div className="booking-fields"><label>Alamat jemput dan antar<textarea required maxLength={300} placeholder="Nama jalan, nomor rumah, dan patokan" value={draft.address} onChange={e=>edit({address:e.target.value})}/></label>
         <VisitTime key={shop.id} shopId={shop.id} label="Usulan jadwal jemput (WIB)" initial={draft.pickupAt} config={shop.delivery} onChange={pickupAt=>edit({pickupAt})}/></div>}
       {pickup&&shop&&<div className="address-tools"><button type="button" aria-expanded={mapOpen} onClick={()=>setMapOpen(!mapOpen)}>{mapOpen?'Tutup peta':draft.pin?'Ubah titik peta':'Tambahkan titik peta'}</button>
         {mapOpen&&<PickupMap center={{lat:shop.lat,lng:shop.lng}} pin={draft.pin} onChange={pin=>edit({pin})}/>}
         {draft.pin&&<button type="button" onClick={async()=>{if(await confirmAction('Hapus titik penjemputan?', 'Titik peta di pesanan ini akan dihapus. Alamat tertulis tetap ada.'))edit({pin:null})}}>Hapus titik</button>}
         <label><input type="checkbox" checked={!!draft.saveAddress} onChange={e=>edit({saveAddress:e.target.checked,defaultAddress:false})}/> Simpan alamat saat memesan</label>
         {draft.saveAddress&&<label><input type="checkbox" checked={!!draft.defaultAddress} onChange={e=>edit({defaultAddress:e.target.checked})}/> Jadikan alamat utama</label>}
       </div>}
     </fieldset>
     </div>{methodChosen&&shop&&<div className="booking-group"><fieldset><legend>Pilih jenis layanan</legend>{[['kg','Kiloan'],['pcs','Satuan']].map(([v,label])=><button key={v} type="button" aria-pressed={category===v} onClick={()=>setCategory(v)}>{label}</button>)}
       {/* Setiap baris menyimpan jumlah dengan id layanan. Saat mengubah batas input, periksa juga quantity di domain.mjs. */}
       {services.filter(s=>s.unit===category).map(s=><label className="booking-service" key={s.id}><ServiceIcon service={s}/><span><b>{s.name}</b><small>{rupiah(s.price)}/{serviceUnit(s)} · {s.eta}</small></span><span className="quantity-unit"><input aria-label={'Jumlah '+s.name} type="number" min="0" max="1000" step={s.unit==='kg'?'0.01':'1'} value={draft.amounts[s.id]||''} placeholder="0" onChange={e=>edit({store:shop.id,amounts:{...draft.amounts,[s.id]:Number(e.target.value)}})}/><small>{serviceUnit(s)}</small></span></label>)}
     </fieldset>
     <small className="weight-note">Untuk kiloan, toko menimbang ulang cucian. Anda bisa menyetujui perubahan total sebelum cucian diproses.</small>
     </div>}</div>{methodChosen&&shop&&<details className="booking-extras"><summary>Catatan dan instruksi khusus <small>(opsional)</small></summary>
     <div className="booking-fields">{([['valuable','Ada barang berharga?'],['bleeds','Ada yang luntur?'],['bag','Tas cucian kembali?']] as const).map(([k,label])=><label key={k}>{label}<select value={draft[k]} onChange={e=>edit({[k]:e.target.value})}><option value="">Pilih</option><option>Ya</option><option>Tidak</option></select></label>)}
     {preferences.map(([key,label,options])=><label key={key}>{label}<select value={draft[key]} onChange={e=>edit({[key]:e.target.value})}><option value="">Sesuai standar toko</option>{options.map(option=><option key={option}>{option}</option>)}</select></label>)}
     <label>Item lain<input value={draft.other} maxLength={80} onChange={e=>edit({other:e.target.value})}/></label></div>
     <label>Catatan (opsional)<textarea maxLength={300} placeholder="Misalnya, pisahkan pakaian putih" value={draft.note} onChange={e=>edit({note:e.target.value})}/></label>
     <small>Catatan dan instruksi · {instructions.length}/500 karakter</small></details>}
   </>}
   {/* Langkah 2 mengikat input ke draft. onChange memanggil edit agar nilai baru tetap ada saat kembali. */}
   {draft.step===2&&<>{savedContact&&savedContact.id===user?.id&&<button type="button" onClick={()=>edit({contact:user.name,phone:savedContact.phone})}>Gunakan kontak profil</button>}<label>Nama pemesan<input autoComplete="name" required maxLength={80} value={draft.contact} onChange={e=>edit({contact:e.target.value})}/></label><label>Nomor telepon<input required type="tel" autoComplete="tel" pattern="[+]?[0-9]{8,18}" placeholder="08…" maxLength={24} value={draft.phone} onChange={e=>edit({phone:e.target.value})}/></label></>}
   {/* Langkah 3 menampilkan data yang akan dikirim. Pesanan belum tersimpan sampai submit berhasil. */}
   {draft.step===3&&<section className="order-review">
     <h3>{shop?.name}</h3>
     <p><MapPin size={16} aria-hidden="true"/><span>{pickup?'Jemput & antar':'Antar sendiri'} · {pickup?draft.address:shop?.address}</span></p>
     {pickup&&<p><Clock3 size={16} aria-hidden="true"/><span>Usulan jemput · {new Date(draft.pickupAt+'+07:00').toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})} WIB</span></p>}
     <p className="review-contact"><span>{draft.contact} · {draft.phone}</span><button type="button" disabled={busy} aria-label="Ubah kontak pemesan" onClick={()=>edit({step:2})}>Ubah</button></p>
     <details><summary>Detail pesanan</summary>
       {cart.map(s=><p key={s.id}>{s.name} · {s.eta}</p>)}
       {instructions&&<p>{instructions}</p>}
     </details>
   </section>}
   {shop&&!acceptsPayment&&<p className="booking-notice" role="status">Pembayaran simulasi belum tersedia. Operator perlu mengaktifkan Midtrans Sandbox.</p>}
   {error&&<p role="alert">{error}</p>}
   {/* Gunakan hasil hitung yang sama untuk ringkasan ini dan expectedTotal di permintaan API. */}
   {demoMode&&cart.length>0&&<label><input type="checkbox" checked={!!draft.voucher} onChange={e=>edit({voucher:e.target.checked})}/> JINJA10 · Diskon simulasi 10% per unit, kecuali ongkir</label>}
   {cart.length>0&&<section className="booking-cart cost-breakdown" aria-label="Rincian biaya"><strong className="cart-title"><ReceiptText size={18}/> Rincian biaya</strong>
     {cart.map(s=><div key={s.id}><span>{s.name}<small>{draft.amounts[s.id]} {serviceUnit(s)} × {rupiah(price(s.price))}</small></span><b>{rupiah(Math.round(price(s.price)*draft.amounts[s.id]))}</b></div>)}
     <div><span>{pickup?'Ongkir pulang-pergi':'Ongkir · antar sendiri'}</span><b>{rupiah(fee)}</b></div>
     <div className="cost-total"><strong>Estimasi total</strong><strong>{rupiah(total)}</strong></div>
     {shop&&(!pickup||draft.pickupAt)&&<QueueEstimate key={draft.step} store={shop.id} services={cart.map(s=>s.id).join(',')} pickupAt={pickup?draft.pickupAt:''}/>}
     {draft.step===3&&cart.some(s=>s.unit==='kg')&&<p>Jika total berubah setelah ditimbang, kamu bisa meninjau dan menyetujuinya.</p>}
   </section>}
   {draft.step===3&&<p>{pickup?'Bayar setelah toko mengonfirmasi jadwal.':'Pembayaran dibuka setelah toko menerima pesanan.'}</p>}
   {/* Tombol kembali mengubah langkah. Tombol submit memicu onSubmit pada form di atas. */}
   <div className="booking-actions">{draft.step>1&&<button type="button" disabled={busy} onClick={()=>edit({step:draft.step-1})}>Kembali</button>}<button disabled={busy||!methodChosen||!acceptsPayment||staff} className="jp-button">{['Lanjut ke identitas','Periksa pesanan',pickup?'Ajukan penjemputan':'Ajukan pesanan'][draft.step-1]}</button></div>
 </form>;
 return <section className={storefront?"booking-section booking-workspace shop-booking":"booking-section booking-workspace"}>
   <header className="booking-mast">
     {storefront&&<img className="booking-photo" src={shop?.photo||"/images/laundry-handover.webp"} alt="" />}
     <div>{storefront?<><a className="booking-back" href="#toko-jinja">← Jelajahi toko</a><h1>{shop?.name}</h1>
       <div className="shop-meta"><span><MapPin/>{shop?.address}</span><span><Clock3/>{shop?.hours}</span></div></>:<h2>Pesan Laundry</h2>}</div>
     <button type="button" className="booking-expand" aria-label="Perbesar formulir" title="Perbesar formulir" onClick={()=>{if(sheet.current)sheet.current.style.minHeight=sheet.current.offsetHeight+'px';expand(true)}}><Maximize2 aria-hidden="true" size={18}/><span>Perbesar formulir ↗</span></button>
   </header>
   {storefront&&shop&&<ShopProfile shop={shop}/>}
   <div ref={sheet} className="booking-sheet">{!expanded&&form}</div>
   {expanded&&<dialog ref={dialog} className="booking-dialog" aria-label="Form reservasi" onCancel={event=>{event.preventDefault();void dismissDialog()}} onClose={()=>{sheet.current?.style.removeProperty('min-height');expand(false)}}><header><strong>Pesan Laundry</strong><button type="button" aria-label="Tutup formulir" onClick={()=>void dismissDialog()}>×</button></header>{form}</dialog>}
   {storefront&&shop&&<ReviewList key={shop.id} shop={shop.id}/>}
 </section>;
}
