import {etaText} from './courierDistance';
import {rupiah,type Delivery} from './api';

// Kolom datetime-local membutuhkan tanggal dan jam tanpa akhiran zona. Tampilkan jam Surabaya dalam WIB.
export function wibInput(date=new Date()) {
  return new Date(date.getTime()+7*3600000).toISOString().slice(0,16);
}
// Gunakan rincian pengantaran yang sama di daftar pesanan dan nota agar jadwal konsisten.
export function DeliveryInfo({delivery,status}: {delivery:Delivery;status?:string}) {
  const display=(value:string)=>new Date(value).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})+' WIB';
  const position=delivery.position;
  return <section className="delivery-info"><strong>Jemput &amp; antar oleh toko</strong>
    <div>{delivery.address?.replace(/^Alamat jemput demo, /,'')} {delivery.pin&&<a href={'https://www.google.com/maps/search/?api=1&query='+delivery.pin.lat+','+delivery.pin.lng} target="_blank" rel="noreferrer">Buka titik di Maps</a>}</div><div>Jemput · {display(delivery.pickupAt)}{delivery.pickupCourier && ' · '+delivery.pickupCourier}</div>
    {delivery.returnAt && <div>Antar kembali · {display(delivery.returnAt)} · {delivery.returnCourier}</div>}
    {status==='Dalam pengantaran'&&delivery.returnCourierPhone&&
      <div>Nomor HP kurir · <a href={'tel:'+delivery.returnCourierPhone}>{delivery.returnCourierPhone}</a></div>}
    {delivery.arrivedAt?<div>Kurir tiba · {display(delivery.arrivedAt)}</div>:
      position&&Date.parse(position.at)>Date.now()-900000&&<div>
        <a href={'https://www.google.com/maps/search/?api=1&query='+position.lat+','+position.lng} target="_blank" rel="noreferrer">Buka lokasi kurir di Maps ↗</a>
        {' · '}Titik terakhir {display(position.at)}
        {delivery.pin&&<div>{etaText(position,delivery.pin,Date.parse(position.at))}</div>}
      </div>}
    <div>Ongkir pulang-pergi · {rupiah(delivery.fee)}</div>
  </section>;
}
