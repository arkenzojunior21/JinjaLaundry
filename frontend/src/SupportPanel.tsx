import {Evidence} from './Evidence';
import {useState} from 'react';
import {rupiah} from './api';
import './support.css';

const actions={create:'Kirim laporan',reply:'Kirim balasan',resolve:'Selesaikan laporan',reopen:'Buka kembali',escalate:'Teruskan ke admin'};
const events={create:'Laporan baru',reply:'Balasan',resolve:'Penyelesaian',reopen:'Dibuka kembali',escalate:'Diteruskan ke admin'};
const roles={customer:'Pelanggan',partner:'Mitra',admin:'Admin',staff:'Staf'};
type Action=keyof typeof actions;
type Message={action:Action;role:keyof typeof roles;actor?:string;at?:string;note:string;refund?:{amount:number;closedAt?:string}};
type Ticket={number?:string;category?:string;at:string;dueAt?:string;open:boolean;note:string;response?:string;escalatedAt?:string;messages?:Message[]};
export type SupportOrder={id:string;hideEvidence?:boolean;support?:Ticket;supportHistory?:Ticket[]};

function date(at:string){
  return new Date(at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';
}

function Thread({ticket}:{ticket:Ticket}){
  const due=ticket.open&&ticket.dueAt;
  return <div className="support-thread">
    <strong>{ticket.number||'Tiket lama'} · {ticket.category||'Lainnya'}</strong>
    <p>{ticket.open?(ticket.escalatedAt?'Diteruskan ke admin':'Terbuka'):'Selesai'}</p>
    {due&&<p className={Date.parse(due)<Date.now()?'support-late':''}>
      {Date.parse(due)<Date.now()?'Melewati target':'Target penyelesaian'} · {date(due)}
    </p>}
    {ticket.messages?ticket.messages.map((m,i)=><div key={i} className="support-message">
      <small>{events[m.action]} · {roles[m.role]} {m.actor} {m.at&&'· '+date(m.at)}</small>
      <p>{m.note}</p>
      {m.refund&&<strong>Refund {rupiah(m.refund.amount)} · {m.refund.closedAt?'Penyelesaian dicatat '+date(m.refund.closedAt):'Disetujui, menunggu penyelesaian'}</strong>}
    </div>):<><p>{date(ticket.at)} · {ticket.note}</p>{ticket.response&&<p>Jawaban · {ticket.response}</p>}</>}
  </div>;
}

type Props={order:SupportOrder;staff:boolean;admin:boolean;canRefund:boolean;busy:boolean;refresh:()=>void;submit:(body:object)=>void};
export function SupportPanel({order,staff,admin,canRefund,busy,refresh,submit}:Props){
  const ticket=order.support;
  const [action,setAction]=useState<Action>(ticket?.open?'reply':'create');
  if(staff&&!ticket)return null;
  return <div className="support-panel">
    <strong>Bantuan pesanan</strong>
    {ticket&&<Thread ticket={ticket}/>}
    {!order.hideEvidence&&(!staff||admin||!!ticket)&&<Evidence orderId={order.id} ticket={ticket?.open?ticket.number:undefined} disabled={busy}/>}
    {!staff&&!order.hideEvidence&&!ticket?.open&&<small>Setelah mengirim laporan, Anda dapat menambahkan bukti foto.</small>}
    {ticket&&<button type="button" disabled={busy} onClick={refresh}>Segarkan percakapan</button>}
    {(!staff||ticket?.open)&&<form onSubmit={e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      submit({action,note:fields.get('note'),category:fields.get('category')??undefined,refund:Number(fields.get('refund')||0),
        ticket:ticket?.number??null,version:ticket?.messages?.length??0});
    }}>
      {ticket&&<label>Tindakan
        <select value={action} onChange={e=>setAction(e.target.value as Action)}>
          {ticket.open?<><option value="reply">Balas pesan</option>
            {!ticket.escalatedAt&&!admin&&<option value="escalate">Teruskan ke admin</option>}
            {staff&&(!ticket.escalatedAt||admin)&&<option value="resolve">Selesaikan laporan</option>}</>
          :<><option value="create">Buat laporan baru</option><option value="reopen">Buka kembali tiket terakhir</option></>}
        </select>
      </label>}
      {action==='create'&&<label>Kategori masalah
        <select name="category" required defaultValue="">
          <option value="" disabled>Pilih kategori</option>
          {['Kualitas cucian','Hilang atau rusak','Penjemputan dan pengantaran','Pembayaran','Lainnya'].map(c=><option key={c}>{c}</option>)}
        </select>
      </label>}
      <label>{action==='create'?'Laporkan masalah pesanan':action==='resolve'?'Tanggapan dan penyelesaian':'Pesan'}
        <textarea name="note" required maxLength={800} rows={3}/>
      </label>
      {canRefund&&action==='resolve'&&<label>Refund yang disetujui (Rp, opsional)<input name="refund" type="number" min="1" step="1"/></label>}
      <button disabled={busy}>{actions[action]}</button>
    </form>}
    {!!order.supportHistory?.length&&<details><summary>Tiket sebelumnya ({order.supportHistory.length})</summary>
      {order.supportHistory.slice().reverse().map(t=><Thread key={t.number} ticket={t}/>)}
    </details>}
  </div>;
}
