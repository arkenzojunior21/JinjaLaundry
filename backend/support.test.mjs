import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changeSupport,settleSupportRefund} from './support.mjs';

const send=(order,role,action,extra={})=>changeSupport(order,{role,name:'Nama'},{action,note:'Pesan',...extra});

test('Percakapan, eskalasi, dan buka kembali mempertahankan riwayat',()=>{
  const order={};
  assert.throws(()=>send(order,'customer','create',{category:'?' }),{status:422});
  assert.match(send(order,'customer','create',{category:'Pembayaran'}),/^Laporan pelanggan · TK-/);
  const ticket=order.support;
  assert.equal(Date.parse(ticket.dueAt)-Date.parse(ticket.at),86400000);
  assert.throws(()=>send(order,'customer','create'),{status:409});
  assert.match(send(order,'partner','reply'),/^Tanggapan · /);
  assert.throws(()=>send(order,'customer','reply',{version:1}),{status:409});
  send(order,'customer','reply',{version:2,ticket:ticket.number});
  send(order,'partner','escalate');
  assert.throws(()=>send(order,'customer','escalate'),{status:409});
  assert.throws(()=>send(order,'partner','resolve'),{status:403});
  assert.throws(()=>send(order,'customer','resolve'),{status:403});
  assert.equal(order.support.open,true);
  send(order,'admin','resolve');
  assert.throws(()=>send(order,'partner','reopen'),{status:403});
  send(order,'customer','reopen');
  assert.equal(order.support.open,true);
  assert.equal(order.support.closedAt,undefined);
  assert.equal(order.support.messages.length,6);
  assert.equal(order.support.number,ticket.number);
});

test('Refund pada tiket arsip dilacak sampai pencatatan penyelesaian',()=>{
  const order={status:'Selesai',payment:{status:'Lunas',amount:3000},payout:{amount:3000}};
  send(order,'customer');
  assert.throws(()=>send(order,'partner','resolve',{refund:500}),{status:403});
  assert.throws(()=>send(order,'admin','reply',{refund:500}),{status:403});
  assert.throws(()=>send(order,'admin','resolve',{refund:3001}),{status:409});
  send(order,'admin',undefined,{refund:500});
  assert.equal(order.balance.afterPayout,true);
  send(order,'customer');
  assert.throws(()=>send(order,'admin','resolve',{refund:500}),{status:409});
  const refund=order.supportHistory[0].messages[1].refund;
  assert.equal(refund.closedAt,undefined);
  order.balance.closedAt=new Date().toISOString();
  settleSupportRefund(order);
  assert.equal(refund.closedAt,order.balance.closedAt);
  assert.throws(()=>send(order,'admin','resolve',{refund:2501}),{status:409});
  send(order,'admin','resolve',{refund:2500});
  assert.equal(order.priorRefunds,-500);
  assert.equal(order.adjustmentHistory.length,1);
});

test('Tiket lama dapat dilanjutkan tanpa menghilangkan jawaban',()=>{
  const order={support:{at:new Date().toISOString(),open:false,note:'Laporan',response:'Jawaban'}};
  send(order,'customer','reopen',{ticket:null,version:0});
  assert.deepEqual(order.support.messages.map(m=>m.note),['Laporan','Jawaban','Pesan']);
});

test('Refund ditolak tanpa pembayaran lunas dan serah terima, atau jika nominal tidak valid',()=>{
  const order={status:'Diterima',payment:{status:'Lunas',amount:3000}};
  send(order,'customer');
  const reject=refund=>assert.throws(()=>send(order,'admin','resolve',{refund}),{status:409});
  reject(1);
  order.status='Sudah diserahkan';
  order.payment.status='Menunggu transfer';
  reject(1);
  order.payment.status='Lunas';
  for(const amount of [-1,0.5,'100'])reject(amount);
  assert.equal(order.support.open,true);
  assert.equal(order.support.messages.length,1);
  assert.equal(order.balance,undefined);
  send(order,'admin','resolve',{refund:3000});
  assert.equal(order.balance.amount,-3000);
});
