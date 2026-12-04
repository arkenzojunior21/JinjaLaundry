import {PartnerPreview} from './PartnerPreview';
import './partner-preview.css';
import {GarmentGallery} from './GarmentGallery';
import {useState} from 'react';
import {BedDouble, ClipboardList, Layers, MapPin, PackageSearch, Shirt, Store, Tickets, WashingMachine} from 'lucide-react';
import {api,errorText,rupiah,type Order,type Shop,type User} from './api';
import './public-pages.css';

export const publicLinks = [
 ['layanan','Layanan'],['harga','Harga'],['reservasi','Reservasi'],
 ['lacak','Cek status'],['kemitraan','Kemitraan'],['ketentuan','Ketentuan'],
] as const;

function Catalog({shops}:{shops:Shop[]}){
 const [choice,setChoice]=useState(''),[unit,setUnit]=useState('semua'),[eta,setEta]=useState('');
 const stores=shops.filter(s=>s.active), selected=stores.find(s=>s.id===choice)||stores[0];
 const offers=(selected?.services||[]).filter(v=>v.available&&(unit==='semua'||v.unit===unit));
 const durations=[...new Set(offers.map(v=>v.eta))];
 return <section className="jp pricing">
   <h2>Layanan dan harga</h2><p>Pilih toko, jenis cucian, lalu waktu pengerjaan.</p>
   <div className="rate-controls">
     <label>Toko mitra<select value={selected?.id||''} onChange={e=>{setChoice(e.target.value);setEta('')}}>{stores.map(shop=><option key={shop.id} value={shop.id}>{shop.name}</option>)}</select></label>
     <label>Jenis layanan<select value={unit} onChange={e=>{setUnit(e.target.value);setEta('')}}><option value="semua">Semua layanan</option><option value="kg">Kiloan</option><option value="pcs">Satuan</option></select></label>
     <label>Durasi<select value={eta} onChange={e=>setEta(e.target.value)}><option value="">Semua durasi</option>{durations.map(d=><option key={d}>{d}</option>)}</select></label>
   </div>
   <div className="jp-sheet price-table"><div className="rate-columns"><span>Layanan</span><span>Tarif</span></div>
   {offers.filter(o=>!eta||eta===o.eta).map(o=><div className="jp-row" key={o.id}><span><strong>{o.name}</strong><small className="rate-eta">{o.eta}</small></span><b>{rupiah(o.price)}/{o.unit}</b></div>)}
   {!offers.length&&<p>Belum ada layanan tersedia.</p>}</div>
   {selected&&offers.length>0&&<a className="jp-button" href={'#toko/'+selected.id}>Pesan di {selected.name}</a>}
 </section>;

}

function Tracking({user,login}:{user:User|null;login:()=>void}){
 const [id,setId]=useState(''),[order,setOrder]=useState<Order|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 return <section className="jp jp-tracking"><PackageSearch size={48}/><h2>Lacak cucianmu</h2><p>{user?'Masukkan nomor yang tertera di nota JINJA.':'Masuk dengan akun pemesan untuk melihat progres cucianmu.'}</p><form className="jp-sheet" onSubmit={async e=>{e.preventDefault();if(!user){login();return}setBusy(true);setOrder(null);setErr('');try{setOrder(await api<Order>('/api/orders/'+encodeURIComponent(id.trim().toUpperCase())))}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}>{user&&<label>Nomor pesanan<input placeholder="JL-…" value={id} required disabled={busy} onChange={e=>{setId(e.target.value);setOrder(null);setErr('')}}/></label>}<button className="jp-button" disabled={busy}>{busy?'Mencari…':user?'Lacak pesanan':'Masuk untuk melacak'}</button>{err&&<p role="alert">{err}</p>}{order&&<div role="status" className="jp-row"><span><strong>{order.shopName}</strong><small>{order.id}</small></span><b>{order.status}</b></div>}</form></section>
}

const rules=[
 ['Pilihan toko','Setiap pesanan berisi layanan dari satu mitra. Periksa nama dan alamat toko sebelum mengonfirmasi.'],
 ['Tarif layanan','Tarif per kg atau per item terlihat sebelum pemesanan. Tarif yang tersimpan pada pesanan mengikuti harga saat dikonfirmasi.'],
 ['Penimbangan','Jumlah kiloan saat memesan adalah estimasi. Pelanggan dapat meninjau dan menyetujui perubahan total setelah mitra menimbang cucian.'],
 ['Serah terima','Pelanggan membawa cucian langsung ke toko yang dipilih.'],
 ['Status pesanan','Mitra dapat menerima atau menolak pesanan. Lihat progres dan alasan penolakan melalui akun pelanggan.'],
];
export function PublicPage({demo,route,shops,user,login,partnerLogin}:{demo:boolean;route:string;shops:Shop[];user:User|null;login:()=>void;partnerLogin:()=>void}){
 if(route==='layanan')return <GarmentGallery/>;
 if(route==='lacak')return <Tracking key={user?.id} user={user} login={login}/>;
 if(route==='ketentuan')return <section className="jp"><h2>Ketentuan pemesanan</h2><p>Panduan transaksi di JINJA LAUNDRY.</p><dl className="jp-sheet">{rules.map(([t,d])=><div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>;
 if(route==='kemitraan')return <section className="jp partner-workbench"><div className="jp-partner"><div><h2>Kelola toko laundry di Surabaya</h2><p>Atur tarif, periksa pesanan masuk, dan lihat pencairan QRIS tokomu.</p>{user?.role==='partner'?<a className="jp-button" href="#ruang">Buka ruang mitra</a>:<><a className="jp-button" href="#daftar-mitra">Daftar menjadi mitra</a> {demo&&<button onClick={partnerLogin}>Coba akun demo</button>}</>}</div></div><div id="putar" className="report-stage"><PartnerPreview key={user?.shopId||"demo"} shopId={user?.role==='partner'?user.shopId||undefined:undefined}/></div><div className="jp-benefits">{[{Icon:MapPin,t:'Tampil di peta',d:'Pelanggan menemukan toko berdasarkan area dan foto sampul.'},{Icon:Tickets,t:'Atur tarif sendiri',d:'Kelola harga, satuan, serta estimasi pengerjaan.'},{Icon:ClipboardList,t:'Tangani pesanan',d:'Terima cucian, catat berat aktual, dan perbarui progres.'}].map(({Icon,t,d})=><article key={t}><Icon/><h2>{t}</h2><p>{d}</p></article>)}</div></section>;
 return <Catalog shops={shops}/>;
}
