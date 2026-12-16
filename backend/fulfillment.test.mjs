import test from 'node:test';
import assert from 'node:assert/strict';
import {deadline,autoComplete} from './fulfillment.mjs';
import {changeOrder} from './domain.mjs';
import {commissionDetails} from './commission.mjs';

test('Campuran ekspres, rentang hari, waktu tutup dan hari libur WIB',()=>{
  const from='2026-12-16T16:00:00+07:00';
  const hours={start:8,end:18,holidays:'2026-12-17'};
  assert.equal(deadline([{eta:'6 jam'}],from,hours),'2026-12-18T05:00:00.000Z');
  assert.equal(deadline([{eta:'30 menit'},{eta:'1-2 hari'}],from,hours),'2026-12-18T09:00:00.000Z');
  assert.equal(deadline([{eta:'1 jam'}],from),'2026-12-16T10:00:00.000Z');
});

test('Kantong lengkap sebelum penyerahan dan masa sanggah sebelum pencairan',()=>{
 const o={id:'JL-X',status:'Diterima',items:[{unit:'pcs',eta:'6 jam'}],shopId:'a',payment:{provider:'midtrans',status:'Lunas',amount:20000}};
 const act=(action,patch={})=>changeOrder(o,{role:'partner',shopId:'a',id:'p'},{action,...patch});
 assert.throws(()=>act('process'),{status:409});
 act('intake',{bags:2,label:'A1',condition:'OK'});
 act('process');assert.ok(o.dueAt);
 assert.throws(()=>act('revise-target',{dueAt:'2000-01-01',reason:'Uji'}),{status:422});
 const prior=o.dueAt;
 act('revise-target',{dueAt:'2099-01-01T12:00:00+07:00',reason:'Perawatan mesin'});
 assert.equal(o.targetHistory[0].previous,prior);
 act('stage',{step:'Pencucian'});
 act('finish');
 assert.throws(()=>act('handover',{bags:1}),{status:409});
 for(const bagCodes of [undefined,['JL-X-1','JL-X-1'],['JL-X-1','JL-Y-2'],['JL-X-1']])
   assert.throws(()=>act('handover',{bags:2,bagCodes}),{status:409});
 act('handover',{bags:2,bagCodes:['JL-X-2','JL-X-1']});
 assert.equal(o.bagsVerified,2);
 assert.equal(commissionDetails(o).availableAmount,0);
 assert.equal(autoComplete(o),false);
 o.support={open:true};
 const later=Date.parse(o.disputeUntil)+1;
 assert.equal(autoComplete(o,later),false);
 o.support.open=false;
 assert.equal(autoComplete(o,later),true);
 assert.equal(commissionDetails(o).availableAmount,20000);
 assert.equal(autoComplete(o,later),false);
});
