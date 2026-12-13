import {rupiah,type Delivery} from './api';

// Kolom datetime-local membutuhkan tanggal dan jam tanpa akhiran zona. Tampilkan jam Surabaya dalam WIB.
export function wibInput(date=new Date()) {
  return new Date(date.getTime()+7*3600000).toISOString().slice(0,16);
}
// Gunakan rincian pengantaran yang sama di daftar pesanan dan nota agar jadwal konsisten.
export function DeliveryInfo({delivery}: {delivery:Delivery}) {
  const display=(value:string)=>new Date(value).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})+' WIB';
  return <section className="delivery-info"><strong>Jemput &amp; antar oleh toko</strong>
    <div>{delivery.address} {delivery.pin&&<a href={'https://www.google.com/maps/search/?api=1&query='+delivery.pin.lat+','+delivery.pin.lng} target="_blank" rel="noreferrer">Buka titik di Maps</a>}</div><div>Jemput · {display(delivery.pickupAt)}{delivery.pickupCourier && ' · '+delivery.pickupCourier}</div>
    {delivery.returnAt && <div>Antar kembali · {display(delivery.returnAt)} · {delivery.returnCourier}</div>}
    <div>Ongkir pulang-pergi · {rupiah(delivery.fee)}</div>
  </section>;
}
