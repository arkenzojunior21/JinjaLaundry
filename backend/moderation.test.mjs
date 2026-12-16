import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testDatabase} from './test-database.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {createApi} from './api.mjs';

test('Moderasi terbatas, tercatat, dapat dipulihkan, dan memengaruhi rating publik',async t=>{
 const db=await testDatabase();
 const pool=db.connect();
 const api=createApi({pool,demo:true});
 t.after(async()=>{try{await api.close()}finally{await db.close()}});
 await pool.query(`INSERT INTO orders(id,shop_id,customer_id,request_id,doc)
   SELECT 'rev-'||n,'1','pelanggan','req-'||n,'{}'::jsonb FROM generate_series(1,11) n;
   INSERT INTO order_reviews(order_id,rating,comment,demo)
   SELECT id,4,'Teks asli',true FROM orders ORDER BY id`);
 async function call(url,cookie='',payload,status=200){
   const res=await api.inject({url:'/api/'+url,method:payload?'PATCH':'GET',headers:{cookie},payload});
   assert.equal(res.statusCode,status,url+' '+res.statusCode);
   return res.json();
 }
 async function login(username){
   const res=await api.inject({url:'/api/login',method:'POST',payload:{username,password:DEMO_PASSWORD}});
   assert.equal(res.statusCode,200);
   return res.headers['set-cookie'].split(';')[0];
 }
 const admin=await login('admin');
 await call('moderation',await login('mitra1'),undefined,403);
 const {reviews,next}=await call('moderation',admin);
 assert.equal(reviews.length,10);
 assert.equal((await call('moderation?before='+next,admin)).reviews.length,1);
 const id=reviews[0].id;
 const action={version:0,hidden:true,reason:'Data pribadi'};
 const path='moderation/'+id;
 await pool.query("UPDATE accounts SET admin_scopes=$1 WHERE id='admin'",[['finance']]);
 await call(path,admin,action,403);
 await pool.query("UPDATE accounts SET admin_scopes=$1 WHERE id='admin'",[['support']]);
 await call(path,admin,{...action,reason:'   '},422);
 await call(path,admin,action);
 await call(path,admin,action,409);
 assert.equal((await call('ratings'))[0].count,10);
 assert.ok(!(await call('reviews')).reviews.some(r=>r.id===id));
 const hidden=await call('moderation?visibility=hidden',admin);
 assert.equal(hidden.reviews[0].reason,action.reason);
 await call(path,admin,{version:1,hidden:false,reason:'Sudah diperiksa'});
 assert.equal((await call('ratings'))[0].count,11);
 const restored=(await call('reviews')).reviews.find(r=>r.id===id);
 assert.equal(restored.comment,'Teks asli');
 assert.equal(restored.reason,undefined);
 assert.equal((await call('activity',admin)).entries.filter(e=>e.description.startsWith('Ulasan #'+id+' ')).length,2);
});
