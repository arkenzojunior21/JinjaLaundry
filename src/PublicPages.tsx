import {GarmentGallery} from './GarmentGallery';
import {useState} from 'react';
import {BedDouble, ClipboardList, Layers, MapPin, PackageSearch, Shirt, Store, Tickets, WashingMachine} from 'lucide-react';
import {api,errorText,rupiah,type Order,type Shop,type User} from './api';
import './public-pages.css';

export const publicLinks = [
 ['layanan','Layanan'],['harga','Harga'],['reservasi','Reservasi'],
 ['lacak','Cek status'],['kemitraan','Kemitraan'],['ketentuan','Ketentuan'],
] as const;

function Catalog({shops,route}:{shops:Shop[];route:string}){
 const [choice,setChoice]=useState(''),[unit,setUnit]=useState('semua'),[eta,setEta]=useState('');
 const stores=shops.filter(s=>s.active), selected=stores.find(s=>s.id===choice)||stores[0];
 const offers=(selected?.services||[]).filter(v=>v.available&&(unit==='semua'||v.unit===unit));
 const durations=[...new Set(offers.map(v=>v.eta))];
 const reservation=route==='reservasi';
 if(!reservation)return <section className="jp pricing">
   <h2>Layanan dan harga</h2><p>Pilih toko, jenis cucian, lalu waktu pengerjaan.</p>
   <div className="price-filters" role="group" aria-label="Toko mitra">{stores.map(shop=><button key={shop.id} aria-pressed={selected?.id===shop.id} onClick={()=>{setChoice(shop.id);setEta('')}}>{shop.name}</button>)}</div>
   <div className="price-filters units" role="group" aria-label="Jenis layanan">{[['semua','Semua layanan'],['kg','Kiloan'],['pcs','Satuan']].map(([key,label])=><button key={key} aria-pressed={unit===key} onClick={()=>{setUnit(key);setEta('')}}>{label}</button>)}</div>
   <div className="jp-sheet price-table"><div className="price-filters"><strong>Durasi</strong>{['',...durations].map(d=><button key={d} aria-pressed={eta===d} onClick={()=>setEta(d)}>{d||'Semua'}</button>)}</div>
   {offers.filter(o=>!eta||eta===o.eta).map(o=><div className="jp-row" key={o.id}><strong>{o.name}</strong><b>{rupiah(o.price)}/{o.unit}</b></div>)}
   {!offers.length&&<p>Belum ada layanan tersedia.</p>}</div>
   {selected&&offers.length>0&&<a className="jp-button" href={'#toko/'+selected.id}>Pesan di {selected.name}</a>}
 </section>;
 return <section className="jp"><h2>{reservation?'Reservasi laundry':'Layanan dan harga'}</h2><p>{reservation?'Pilih toko tempat kamu akan menyerahkan cucian.':'Lihat tarif dan waktu pengerjaan yang ditetapkan masing-masing toko.'}</p><div className="jp-columns"><div className="jp-sheet"><label>Pilih toko mitra<select value={selected?.id||''} onChange={e=>{setChoice(e.target.value);setEta('')}}>{stores.map(s=><option key={s.id} value={s.id}>{s.name} · {s.area}</option>)}</select></label>{selected?<><div className="jp-chips">{[['semua','Semua'],['kg','Kiloan'],['pcs','Satuan']].map(([v,t])=><button key={v} aria-pressed={unit===v} onClick={()=>{setUnit(v);setEta('')}}>{t}</button>)}</div>{!reservation&&durations.length>0&&<label>Waktu pengerjaan<select value={eta} onChange={e=>setEta(e.target.value)}><option value="">Semua durasi</option>{durations.map(d=><option key={d}>{d}</option>)}</select></label>}{offers.filter(v=>!eta||v.eta===eta).map(v=><div className="jp-row" key={v.id}><span><strong>{v.name}</strong><small>{v.eta}</small></span><b>{rupiah(v.price)}/{v.unit}</b></div>)}{!offers.length&&<p>Belum ada layanan dalam kategori ini.</p>}{offers.length>0&&<a className="jp-button" href={'#toko/'+selected.id}>{reservation?'Lanjut pilih cucian':'Pesan di toko ini'}</a>}</>:<p>Belum ada toko aktif.</p>}</div>{selected&&<aside className="jp-photo"><img src={selected.photo} alt={selected.name}/><h2>{selected.name}</h2><p><MapPin size={16}/> {selected.address}</p><small>{selected.hours}</small></aside>}</div></section>
}

function Tracking({user,login}:{user:User|null;login:()=>void}){
 const [id,setId]=useState(''),[order,setOrder]=useState<Order|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 return <section className="jp jp-tracking"><PackageSearch size={48}/><h2>Lacak cucianmu</h2><p>Gunakan nomor pesanan JINJA dari halaman Pesanan saya.</p><form className="jp-sheet" onSubmit={async e=>{e.preventDefault();if(!user){login();return}setBusy(true);setOrder(null);setErr('');try{setOrder(await api<Order>('/api/orders/'+encodeURIComponent(id.trim().toUpperCase())))}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}><label>Nomor pesanan<input placeholder="JL-…" value={id} required disabled={busy} onChange={e=>{setId(e.target.value);setOrder(null);setErr('')}}/></label><button className="jp-button" disabled={busy}>{busy?'Mencari…':user?'Lacak pesanan':'Masuk untuk melacak'}</button>{err&&<p role="alert">{err}</p>}{order&&<div role="status" className="jp-row"><span><strong>{order.shopName}</strong><small>{order.id}</small></span><b>{order.status}</b></div>}</form></section>
}

const rules=[
 ['Pilihan toko','Setiap pesanan berisi layanan dari satu mitra. Periksa nama dan alamat toko sebelum mengonfirmasi.'],
 ['Tarif layanan','Tarif per kg atau per item terlihat sebelum pemesanan. Tarif yang tersimpan pada pesanan mengikuti harga saat dikonfirmasi.'],
 ['Penimbangan','Jumlah kiloan saat memesan adalah estimasi. Pelanggan dapat meninjau dan menyetujui perubahan total setelah mitra menimbang cucian.'],
 ['Serah terima','Pada demo ini, pelanggan membawa cucian langsung ke toko yang dipilih.'],
 ['Status pesanan','Mitra dapat menerima atau menolak pesanan. Lihat progres dan alasan penolakan melalui akun pelanggan.'],
];
export function PublicPage({route,shops,user,login,partnerLogin}:{route:string;shops:Shop[];user:User|null;login:()=>void;partnerLogin:()=>void}){
 if(route==='layanan')return <GarmentGallery/>;
 if(route==='lacak')return <Tracking key={user?.id} user={user} login={login}/>;
 if(route==='ketentuan')return <section className="jp"><h2>Ketentuan pemesanan</h2><p>Panduan transaksi pada demo JINJA LAUNDRY.</p><dl className="jp-sheet">{rules.map(([t,d])=><div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></section>;
 if(route==='kemitraan')return <section className="jp"><div className="jp-partner"><div><Store size={42}/><h2>Ruang untuk mitra laundry Surabaya.</h2><p>Tampilkan layanan tokomu dan kelola pesanan pelanggan dari satu tempat.</p>{user?.role==='partner'?<a className="jp-button" href="#ruang">Buka ruang mitra</a>:<button className="jp-button" onClick={partnerLogin}>Coba akun mitra demo</button>}</div><img src="/images/shop-1.webp" alt="Contoh toko mitra di Surabaya"/></div><div className="jp-benefits">{[{Icon:MapPin,t:'Tampil di peta',d:'Pelanggan menemukan toko berdasarkan area dan foto sampul.'},{Icon:Tickets,t:'Atur tarif sendiri',d:'Kelola harga, satuan, serta estimasi pengerjaan.'},{Icon:ClipboardList,t:'Tangani pesanan',d:'Terima cucian, catat berat aktual, dan perbarui progres.'}].map(({Icon,t,d})=><article key={t}><Icon/><h2>{t}</h2><p>{d}</p></article>)}</div></section>;
 return <Catalog route={route} shops={shops}/>;
}
