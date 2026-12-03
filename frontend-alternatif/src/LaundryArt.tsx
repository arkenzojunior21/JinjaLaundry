import {MapPin,ShoppingBag,ClipboardCheck,Store} from 'lucide-react';
export function OrderGuide(){
 const steps=[{Icon:MapPin,title:'Temukan toko'},{Icon:ShoppingBag,title:'Pilih layanan'},{Icon:ClipboardCheck,title:'Konfirmasi pesanan'},{Icon:Store,title:'Bawa cucian ke toko'}];
 return <section className="order-guide"><div><h2>Cara pesan di Jinja</h2><ol>{steps.map(({Icon,title})=><li key={title}><Icon aria-hidden="true"/>{title}</li>)}</ol></div><img className="tide-story-photo" src="/images/shop-2.webp" alt="Melipat cucian di meja kerja" loading="lazy"/></section>
}
