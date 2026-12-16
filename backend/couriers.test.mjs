import test from 'node:test';
import assert from 'node:assert/strict';
import {testDatabase} from './test-database.mjs';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';

test('Kurir hanya menerima tugas dari toko sendiri, bukti wajib dan akses bisa dicabut',async t=>{
 const db=await testDatabase(),pool=db.connect(),app=createApi({pool,demo:true,gateway:{enabled:true,sandbox:true}});
 t.after(async()=>{await app.close();await db.close()});
 async function call(path,cookie='',payload,status=200,method=payload?'POST':'GET'){
   const r=await app.inject({url:'/api/'+path,method,headers:{cookie},payload});
   assert.equal(r.statusCode,status,r.body);
   return r;
 }
 const login=async username=>(await call('login','',{username,password:DEMO_PASSWORD})).headers['set-cookie'].split(';')[0];
 const partner=await login('mitra1'),other=await login('mitra2');
 const account=(await call('couriers',partner,{username:'kurir1',name:'Dian',password:DEMO_PASSWORD})).json();
 const courier=await login('kurir1');
 await call('orders',courier,undefined,403);
 await call('reports/metrics',courier,undefined,403);
 assert.deepEqual((await call('couriers',courier)).json(),[]);
 const order={id:'JL-test',shopId:'1',delivery:{pickupAt:new Date().toISOString(),address:'Gubeng'},status:'Siap dijemput',payment:{status:'Lunas',amount:20000},items:[]};
 await pool.query("INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES ('JL-test','1','pelanggan','visit',$1)",[order]);
 const path='couriers/JL-test';
 await call(path,other,{courierId:account.id},409);
 await call(path,partner,{courierId:account.id});
 const tasks=(await call('couriers',courier)).json();
 assert.equal(tasks[0].address,'Gubeng');assert.equal(tasks[0].payment,undefined);
 await call(path,courier,{action:'pickup-dispatch'});
 await call(path,courier,{action:'pickup-received'},409);
 await call(path,courier,{action:'location',lat:91,lng:0},422);
 await call(path,courier,{action:'location',lat:-7.3,lng:112.7});
 await call(path,courier,{action:'arrive'});
 await call(path,courier,{action:'pickup-received',proof:'Ayu'});
 assert.deepEqual((await call('couriers',courier)).json(),[]);
 assert.equal((await pool.query("SELECT doc->'delivery' AS delivery FROM orders WHERE id='JL-test'")).rows[0].delivery.position,undefined);
 await call('couriers/'+account.id,partner,undefined,200,'DELETE');
 await call('couriers',courier,undefined,401);
});
