import {VisitTime} from './ScheduleFields';
import type {Delivery,DeliveryOption} from './api';

type Props={
 role:'customer'|'partner';
 order:{id:string;shopId:string;status:string;delivery?:Delivery;payment?:{status:string}};
 config?:DeliveryOption;
 busy:boolean;
 submit:(action:string,fields:object)=>void;
};

export function VisitChange({order,role,config,busy,submit}:Props){
 const d=order.delivery;
 if(!d||!['Lunas','Menunggu pembayaran tunai'].includes(order.payment?.status??'')||!['Siap dijemput','Terjadwal diantar'].includes(order.status))return null;
 const pickup=order.status==='Siap dijemput';
 const previous=pickup?d.pickupAt:d.returnAt;
 const kind=pickup?'jemput':'antar';
 const proposal=d.proposal;
 if(!proposal)return <details>
   <summary>Ajukan perubahan jadwal {kind}</summary>
   <form onSubmit={event=>{
     event.preventDefault();
     const scheduledAt=String(new FormData(event.currentTarget).get('time'))+'+07:00';
     submit('propose-visit',{previous,scheduledAt});
   }}>
     <VisitTime shopId={order.shopId} orderId={order.id} label={'Tanggal '+kind+' baru'} config={config}/>
     <p>Jadwal lama tetap tersimpan sampai {role==='customer'?'toko':'pelanggan'} menyetujui perubahan. Kurir baru dapat berangkat setelah usulan diselesaikan.</p>
     <button disabled={busy}>Kirim usulan jadwal</button>
   </form>
 </details>;
 const respond=(action:string)=>submit(action,{proposalId:proposal.id});
 return <section aria-label="Perubahan jadwal">
   <strong>Usulan jadwal {kind} dari {proposal.by==='customer'?'pelanggan':'toko'}</strong>
   <p>{new Date(proposal.at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'})} WIB</p>
   <p>Jadwal lama tetap tersimpan. Keberangkatan kurir menunggu keputusan.</p>
   {proposal.by===role?<button disabled={busy} onClick={()=>respond('withdraw-visit')}>Tarik usulan jadwal</button>:
     <div className="staff-actions">
       <button disabled={busy} onClick={()=>respond('approve-visit')}>Setujui jadwal baru</button>
       <button disabled={busy} onClick={()=>respond('decline-visit')}>Tolak jadwal baru</button>
     </div>}
 </section>;
}
