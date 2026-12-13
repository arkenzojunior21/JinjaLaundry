import {PartnerPreview} from './PartnerPreview';
import './partner-studio.css';
import {GarmentGallery} from './GarmentGallery';
import {useState} from 'react';
import {BedDouble, ClipboardList, Layers, MapPin, PackageSearch, Shirt, Store, Tickets, WashingMachine} from 'lucide-react';
import {api,errorText,type Order,type User} from './api';
import './public-pages.css';

// Nama rute menghubungkan tautan beranda dengan isi halaman publik.
export const publicLinks = [
 ['layanan','Layanan'],['reservasi','Pesan Laundry'],
 ['lacak','Cek status'],['kemitraan','Kemitraan'],['ketentuan','Ketentuan'],
] as const;

function Tracking({user,login}:{user:User|null;login:()=>void}){
 const [id,setId]=useState(''),[order,setOrder]=useState<Order|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
 // Arahkan tamu untuk masuk lebih dahulu supaya nomor yang diketik tidak hilang ketika login.
 if(!user)return <section className="jp jp-tracking"><PackageSearch size={40}/><h2>Lacak cucianmu</h2><p>Masuk untuk melihat status pesanan dan jadwal pengantaran.</p><button className="jp-button" onClick={login}>Masuk untuk melacak</button></section>;
 return <section className="jp jp-tracking"><PackageSearch size={48}/><h2>Lacak cucianmu</h2><p>Gunakan nomor pesanan JINJA dari halaman Pesanan saya.</p><form className="jp-sheet" onSubmit={async e=>{e.preventDefault();setBusy(true);setOrder(null);setErr('');try{setOrder(await api<Order>('/api/orders/'+encodeURIComponent(id.trim().toUpperCase())))}catch(e){setErr(errorText(e))}finally{setBusy(false)}}}><label>Nomor pesanan<input placeholder="JL-…" value={id} required disabled={busy} onChange={e=>{setId(e.target.value);setOrder(null);setErr('')}}/></label><button className="jp-button" disabled={busy}>{busy?'Mencari…':'Lacak pesanan'}</button>{err&&<p role="alert">{err}</p>}{order&&<div role="status" className="jp-row"><span><strong>{order.shopName}</strong><small>{order.id}</small></span><b>{order.status}</b></div>}</form></section>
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
// Gunakan komponen yang sama untuk baris informasi dengan gambar, judul, dan deskripsi berbeda.
function IllustratedList({items}:{items:string[][]}) {
 return <ul className="illustrated-list">{items.map(([object,title,description])=><li key={object}>
   <img src={`/images/guide-${object}.webp`} width="150" height="110" alt="" loading="lazy"/>
   <h3>{title}</h3><p>{description}</p>
 </li>)}</ul>;
}
export function PublicPage({demo,route,user,login,partnerLogin}:{demo:boolean;route:string;user:User|null;login:()=>void;partnerLogin:()=>void}){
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
 return null;
}
