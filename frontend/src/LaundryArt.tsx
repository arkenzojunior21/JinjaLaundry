import {ClipboardCheck,MapPin,ShoppingBag,Store} from 'lucide-react';
import './laundry-art.css';

export function OrderGuide(){
 const steps=[{Icon:MapPin,title:'Temukan toko'},{Icon:ShoppingBag,title:'Pilih layanan'},{Icon:ClipboardCheck,title:'Konfirmasi pesanan'},{Icon:Store,title:'Bawa cucian ke toko'}];
 return <section className="order-guide"><div><h2>Cara pesan di Jinja</h2><ol>{steps.map(({Icon,title})=><li key={title}><Icon aria-hidden="true"/>{title}</li>)}</ol></div><figure><img src="/images/pressing.webp" alt="Perawatan kemeja di meja setrika" loading="lazy"/></figure></section>
}
