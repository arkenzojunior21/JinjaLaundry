import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {testDatabase} from './test-database.mjs';

test('Konversi unik lintas toko, periode WIB dan akses keuangan',async t=>{
  const db=await testDatabase();
  const pool=db.connect();
  const app=createApi({pool,demo:true});
  t.after(async()=>{await app.close();await db.close()});
  async function login(username){
    const response=await app.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(response.statusCode,200);
    return response.headers['set-cookie'].split(';')[0];
  }
  const [first,second,admin,partner]=await Promise.all(['pelanggan','pelanggan2','admin','mitra1'].map(login));
  async function report(cookie,days=7,status=200){
    const result=await app.inject({method:'GET',url:'/api/reports/conversions?days='+days,headers:{cookie}});
    assert.equal(result.statusCode,status,result.body);
    return result.json();
  }
  async function start(cookie,status=200){
    const result=await app.inject({method:'POST',url:'/api/checkout-start',headers:{cookie},payload:{}});
    assert.equal(result.statusCode,status,result.body);
  }
  await start(partner,403);
  await report(first,7,403);
  await report(admin,9,422);
  assert.deepEqual(await report(admin),{days:7,started:0,submitted:0,percent:null});
  await Promise.all([start(first),start(first)]);
  await pool.query(`UPDATE checkout_starts SET day=day-8,started_at=started_at-interval '8 days'`);
  await start(second);
  await pool.query(`INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES
    ('old','1','pelanggan2','a',jsonb_build_object('createdAt',now()-interval '1 hour')),
    ('new','2','pelanggan','b',jsonb_build_object('createdAt',now(),'status','Dibatalkan')),
    ('new2','1','pelanggan','c',jsonb_build_object('createdAt',now()))`);
  assert.deepEqual(await report(admin),{days:7,started:1,submitted:0,percent:0});
  assert.deepEqual(await report(admin,30),{days:30,started:2,submitted:1,percent:50});
  await start(first);
  assert.deepEqual(await report(admin,30),{days:30,started:2,submitted:1,percent:50});
  await pool.query("UPDATE accounts SET admin_scopes=ARRAY['support'] WHERE username='admin'");
  await report(admin,7,403);
  await pool.query("UPDATE accounts SET admin_scopes=ARRAY['finance'] WHERE username='admin'");
  assert.equal((await report(admin)).started,2);
});
