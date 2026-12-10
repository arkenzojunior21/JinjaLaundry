import {PartnerPreview} from './PartnerPreview';
import {ServiceIcon} from './ServiceIcon';
import './partner-studio.css';
import {GarmentGallery} from './GarmentGallery';
import {useState} from 'react';
import {BedDouble, ClipboardList, Layers, MapPin, PackageSearch, Shirt, Store, Tickets, WashingMachine} from 'lucide-react';
import {api,errorText,rupiah,type Order,type Shop,type User} from './api';
import './public-pages.css';

export const publicLinks = [
 ['layanan','Layanan'],['harga','Harga'],['reservasi','Pesan Laundry'],
 ['lacak','Cek status'],['kemitraan','Kemitraan'],['ketentuan','Ketentuan'],
] as const;

function Catalog({shops}:{shops:Shop[]}){
 const [choice,setChoice]=useState(''),[unit,setUnit]=useState('semua'),[eta,setEta]=useState('');
 const stores=shops.filter(s=>s.active), selected=stores.find(s=>s.id===choice)||stores[0];
 const offers=(selected?.services||[]).filter(v=>v.available&&(unit==='semua'||v.unit===unit));
 const durations=[...new Set(offers.map(v=>v.eta))];
 const duration=durations.includes(eta)?eta:'';
 const visible=offers.filter(offer=>!duration||offer.eta===duration);
 return <section className="rate-catalog" aria-labelledby="rate-title"><div className="rate-inner">
   <h2 id="rate-title">Layanan dan harga</h2>
   <div className="rate-layout"><div className="rate-controls">
     <label>Toko mitra<select value={selected?.id||''} disabled={!stores.length} onChange={e=>{setChoice(e.target.value);setEta('')}}>
       {!stores.length&&<option value="">Belum ada toko</option>}
       {stores.map(store=><option value={store.id} key={store.id}>{store.name} · {store.area}</option>)}
     </select></label>
     <fieldset><legend>Jenis layanan</legend><div>{[['semua','Semua'],['kg','Kiloan'],['pcs','Satuan']].map(([key,label])=><button key={key} aria-pressed={unit===key} onClick={()=>{setUnit(key);setEta('')}}>{label}</button>)}</div></fieldset>
     <label>Waktu pengerjaan<select value={duration} onChange={e=>setEta(e.target.value)}><option value="">Semua durasi</option>{durations.map(d=><option key={d}>{d}</option>)}</select></label>
   </div><div className="rate-results">
     <h3>{selected?.name||'Daftar layanan'}</h3>
     <ul>{visible.map(service=><li key={service.id}><ServiceIcon service={service}/><div><strong>{service.name}</strong><small>{service.eta}</small></div><span>{rupiah(service.price)}<small>per {service.unit==='kg'?'kg':'potong'}</small></span></li>)}</ul>
     {!visible.length&&<p role="status">Belum ada layanan untuk pilihan ini.</p>}
     {selected&&visible.length>0&&<a className="rate-order" href={'#toko/'+selected.id}>Pesan di {selected.name} →</a>}
   </div></div></div></section>;

}

function Tracking({user,login}:{user:User|null;login:()=>void}){
 const [id,setId]=useState(''),[order,setOrder]=useState<Order|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 return <section className="jp jp-tracking"><PackageSearch size={48}/><h2>Lacak cucianmu</h2><p>Gunakan nomor pesanan JINJA dari halaman Pesanan saya.</p><form className="jp-sheet" onSubmit={async e=>{e.preventDefault();if(!user){login();return}setBusy(true);setOrder(null);setErr('');try{setOrder(await api<Order>('/api/orders/'+encodeURIComponent(id.trim().toUpperCase())))}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}><label>Nomor pesanan<input placeholder="JL-…" value={id} required disabled={busy} onChange={e=>{setId(e.target.value);setOrder(null);setErr('')}}/></label><button className="jp-button" disabled={busy}>{busy?'Mencari…':user?'Lacak pesanan':'Masuk untuk melacak'}</button>{err&&<p role="alert">{err}</p>}{order&&<div role="status" className="jp-row"><span><strong>{order.shopName}</strong><small>{order.id}</small></span><b>{order.status}</b></div>}</form></section>
}

const rules = [
 ['outlet','Satu toko per pesanan','Periksa nama dan alamat mitra sebelum konfirmasi.'],
 ['tariff','Cek tarif','Harga per kg atau per potong mengikuti tarif saat pesanan dikonfirmasi.'],
 ['scale','Berat awal adalah estimasi','Jika hasil timbang mengubah total, periksa dan setujui selisihnya.'],
 ['handover','Serah terima','Antar ke toko atau serahkan kepada kurir sesuai jadwal pesanan.'],
 ['orders','Pantau keputusan mitra','Lihat progres atau alasan penolakan di Pesanan saya.'],
];
const benefits = [
 ['Profil dan tarif toko','Tampilkan toko di peta dan tentukan harga kiloan atau satuan.'],
 ['Pesanan dan penimbangan','Terima pesanan, catat berat aktual, dan ajukan perubahan total kepada pelanggan.'],
 ['Pembayaran dan pencairan QRIS','Periksa status pembayaran dan pantau pencatatan dana QRIS yang dicairkan ke toko.'],
 ['Riwayat pesanan','Temukan kembali pesanan yang selesai atau ditolak.'],
];
function IllustratedList({items}:{items:string[][]}) {
 return <ul className="illustrated-list">{items.map(([object,title,description])=><li key={object}>
   <img src={`/images/guide-${object}.webp`} width="150" height="110" alt="" loading="lazy"/>
   <h3>{title}</h3><p>{description}</p>
 </li>)}</ul>;
}
export function PublicPage({demo,route,shops,user,login,partnerLogin}:{demo:boolean;route:string;shops:Shop[];user:User|null;login:()=>void;partnerLogin:()=>void}){
 if(route==='layanan')return <GarmentGallery/>;
 if(route==='lacak')return <Tracking key={user?.id} user={user} login={login}/>;
 if(route==='ketentuan')return <section className="terms-guide"><h2>Ketentuan pemesanan</h2><IllustratedList items={rules}/><h3>Pembatalan dan pembayaran</h3><p>Pesanan dapat dibatalkan sebelum tagihan diterbitkan. Permintaan tanpa tagihan berakhir setelah 24 jam. Untuk tagihan yang sudah terbit, laporkan kendala dari nota agar toko dapat memeriksa dana masuk.</p><h3>Selisih timbang dan barang bermasalah</h3><p>Perubahan biaya memerlukan persetujuan pelanggan. Toko menunggu persetujuan sebelum memproses cucian. Laporkan kehilangan, kerusakan, atau biaya yang keliru melalui bantuan pada nota. Pengelola memeriksa catatan penerimaan dan bukti sebelum menetapkan pengembalian atau kompensasi.</p></section>;
 if(route==='kemitraan')return <section className="partner-studio">
   <header className="studio-intro">
     <div><h2>Kemitraan laundry</h2><p>Tampilkan toko Anda di peta Surabaya, tentukan tarif, dan kelola pesanan pelanggan.</p>
       <div className="studio-actions">{user?.role==='partner'?<a href="#ruang">Buka ruang mitra →</a>:<><a href="#daftar-mitra">Daftar menjadi mitra →</a>{demo&&<button onClick={partnerLogin}>Coba akun demo</button>}</>}</div>
     </div>
     <img src="/images/courtyard.webp" alt="Ilustrasi area kerja mitra laundry" loading="lazy"/>
   </header>
   <section id="putar" className="partner-benefits"><h3>Yang Anda dapatkan sebagai mitra</h3><div className="benefit-spread">
       {(demo||user?.role==='partner')&&<PartnerPreview key={user?.shopId||'sample'} shopId={user?.role==='partner'?user.shopId||undefined:undefined}/>}
       <dl className="benefit-index">{benefits.map(([name,description])=><div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>
     </div></section>
 </section>;
 return <Catalog shops={shops}/>;
}
