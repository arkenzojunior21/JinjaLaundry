import {randomUUID} from 'node:crypto';
import {cleanText,fail} from './domain.mjs';

const categories=['Kualitas cucian','Hilang atau rusak','Penjemputan dan pengantaran','Pembayaran','Lainnya'];
const dueAt=at=>new Date(Date.parse(at)+24*60*60*1000).toISOString();
const ticketNumber=()=>'TK-'+randomUUID().replaceAll('-','').slice(0,16).toUpperCase();

function upgrade(ticket){
  if(ticket.messages)return ticket;
  const messages=[{action:'create',role:'customer',at:ticket.at,note:ticket.note}];
  if(ticket.response)messages.push({action:'resolve',role:'staff',note:ticket.response});
  return {...ticket,number:ticketNumber(),category:'Lainnya',dueAt:dueAt(ticket.at),messages};
}

function approveRefund(order,amount,note,at){
  if(!Number.isSafeInteger(amount)||amount<=0||order.payment?.status!=='Lunas'||
    amount>order.payment.amount+(order.priorAdjustments||0)+(order.balance?.amount||0)||
    (order.balance&&!order.balance.closedAt)||!['Sudah diserahkan','Selesai'].includes(order.status))
    fail(409,'Periksa sisa dana pelanggan, status serah terima dan selisih terbuka.');
  if(order.balance){
    (order.adjustmentHistory??=[]).push(order.balance);
    order.priorAdjustments=(order.priorAdjustments||0)+order.balance.amount;
    order.priorRefunds=(order.priorRefunds||0)+Math.min(0,order.balance.amount);
  }
  const refundId=randomUUID();
  order.balance={...(order.payout?{afterPayout:true}:{}),amount:-amount,openedAt:at,reason:note,refundId};
  return {id:refundId,amount};
}

// Pelanggan dapat memulai tiket lain sebelum pencatatan pengembalian selesai.
export function settleSupportRefund(order){
  const balance=order.balance;
  if(!balance?.refundId||!balance.closedAt)return;
  for(const ticket of [order.support,...(order.supportHistory||[])]){
    const message=ticket?.messages?.find(m=>m.refund?.id===balance.refundId);
    if(message){
      message.refund.closedAt=balance.closedAt;
      return;
    }
  }
}

const labels={create:'Laporan baru',reply:'Balasan',escalate:'Diteruskan ke admin',resolve:'Diselesaikan',reopen:'Dibuka kembali'};

// Pemanggil mengunci baris pesanan, memeriksa akses dan menyimpan peristiwa dalam transaksi yang sama.
export function changeSupport(order,user,body){
  const note=cleanText(body.note,'pesan bantuan',800);
  const customer=user.role==='customer';
  const action=body.action===undefined?(customer?'create':'resolve'):body.action;
  if(typeof action!=='string'||!Object.hasOwn(labels,action))fail(422,'Periksa tindakan tiket.');
  if(!['customer','partner','admin'].includes(user.role)||
    (customer&&action==='resolve')||(!customer&&['create','reopen'].includes(action))||
    (body.refund&&(action!=='resolve'||user.role!=='admin')))fail(403,'Tindakan tiket tidak diizinkan.');

  if((body.ticket!==undefined&&body.ticket!==(order.support?.number??null))||
     (body.version!==undefined&&body.version!==(order.support?.messages?.length??0)))
    fail(409,'Tiket berubah. Segarkan percakapan sebelum melanjutkan.');
  const at=new Date().toISOString();
  const message={action,role:user.role,actor:user.name,at,note};
  let ticket=order.support&&upgrade(order.support);
  if(action==='create'){
    if(ticket?.open)fail(409,'Laporan sebelumnya masih diperiksa.');
    const category=body.category===undefined?'Lainnya':body.category;
    if(!categories.includes(category))fail(422,'Periksa kategori laporan.');
    if(ticket)(order.supportHistory??=[]).push(ticket);
    ticket={number:ticketNumber(),category,open:true,note,at,dueAt:dueAt(at),messages:[]};
  }else if(action==='reopen'){
    if(!ticket||ticket.open)fail(409,'Hanya tiket terakhir yang telah selesai dapat dibuka kembali.');
    ticket.open=true;
    ticket.dueAt=dueAt(at);
    delete ticket.closedAt;
    delete ticket.response;
  }else{
    if(!ticket?.open)fail(409,'Laporan sudah ditutup.');
    if(action==='escalate'){
      if(ticket.escalatedAt)fail(409,'Tiket sudah diteruskan ke admin.');
      ticket.escalatedAt=at;
    }
    if(action==='resolve'){
      if(ticket.escalatedAt&&user.role!=='admin')fail(403,'Hanya admin dapat menyelesaikan tiket eskalasi.');
      if(body.refund)message.refund=approveRefund(order,body.refund,note,at);
      ticket.open=false;
      ticket.response=note;
      ticket.closedAt=at;
    }
  }
  ticket.messages.push(message);
  order.support=ticket;
  return (customer?'Laporan pelanggan':'Tanggapan')+' · '+ticket.number+' · '+labels[action]+' · '+note;
}
