import {test} from 'node:test';
import assert from 'node:assert/strict';
import {connect} from './postgres.mjs';
import {metrics} from './metrics.mjs';

test('Ringkasan menolak lintas toko, pelanggan dan admin tanpa akses keuangan',async()=>{
  await assert.rejects(metrics(null,{role:'partner',shopId:'a'},{shop:'b'}),{status:403});
  await assert.rejects(metrics(null,{role:'customer'}),{status:403});
  await assert.rejects(metrics(null,{role:'admin',scopes:['support']}),{status:403});
  await assert.rejects(metrics(null,{role:'admin'},{days:'15'}),{status:422});
});

test('Ringkasan memisahkan tugas lama dari periode transaksi dan menghitung pelanggan berulang',async t=>{
  const pool=connect(),db=await pool.connect();
  t.after(async()=>{db.release();await pool.end()});
  await db.query('CREATE TEMP TABLE orders(id serial,customer_id text,shop_id text,doc jsonb)');
  const old='2020-01-01T00:00:00Z',now=new Date().toISOString();
  const add=(shop,doc)=>db.query("INSERT INTO pg_temp.orders(customer_id,shop_id,doc) VALUES ('c',$1,$2)",[shop,{createdAt:now,...doc}]);
  await add('a',{status:'Diproses',createdAt:old,dueAt:old,support:{open:true,dueAt:old,escalatedAt:old}});
  await add('a',{status:'Diterima',intake:{},balance:{amount:-4000}});
  await add('b',{status:'Diproses',balance:{amount:-2000,closedAt:now}});
  for(const status of ['Selesai','Sudah diserahkan'])await add('a',{status,items:[{name:'Setrika'},{name:'Setrika'}],payment:{status:'Lunas'},readyAt:old,dueAt:now});
  const row=await metrics(db,{role:'partner',shopId:'a'});
  assert.deepEqual({...row,at:null},{at:null,orders:3,production:2,overdue:1,missing:1,tickets:1,late:1,escalated:1,refunds:1,amount:4000,pending:0,expired:0,paid:2,completed:2,customers:1,repeat:1,measured:2,punctual:2,services:[{name:'Setrika',orders:2}]});
  const all=await metrics(db,{role:'admin'});
  assert.equal(all.orders,4);
  assert.equal(all.refunds,1);
  assert.equal((await metrics(db,{role:'admin'},{shop:'b'})).orders,1);
});
