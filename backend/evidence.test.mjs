import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {testDatabase} from './test-database.mjs';
import {maintainOrders} from './maintenance.mjs';
import {evidenceSql} from './evidence.mjs';

test('Bukti foto privat dibatasi menurut pemilik, izin, tiket aktif, kuota, dan masa simpan',async t=>{
  const db=await testDatabase(),pool=db.connect();
  const api=createApi({pool,demo:true,gateway:{enabled:false,sandbox:true}});
  t.after(async()=>{await api.close();await db.close()});
  await pool.query(evidenceSql);
  async function login(username){
    const res=await api.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(res.statusCode,200);
    return res.headers['set-cookie'].split(';')[0];
  }
  const buyer=await login('pelanggan'),other=await login('pelanggan2'),partner=await login('mitra1');
  const outsider=await login('mitra2'),admin=await login('admin');
  const ticket='TK-1',order={id:'test',status:'Selesai',customerId:'pelanggan',shopId:'1',support:{open:true,number:ticket}};
  await pool.query("INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES ('test','1','pelanggan','r',$1)",[order]);
  const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jpGUAAAAASUVORK5CYII=';
  async function request(cookie,status,payload,id=''){
    const res=await api.inject({method:payload?'POST':'GET',url:'/api/orders/test/evidence'+(id?'/'+id:''),headers:{cookie},payload});
    assert.equal(res.statusCode,status,'HTTP '+res.statusCode);
    return res;
  }
  await request('',401);
  await request(buyer,422,{ticket,photo:'tulisan'});
  await request(buyer,413,{ticket,photo:'data:image/png;base64,'+Buffer.alloc(2097153).toString('base64')});
  await request(buyer,409,{ticket:'TK-0',photo});
  const [saved]=(await request(buyer,200,{ticket,photo})).json();
  assert.equal(saved.ticket,ticket);
  assert.equal(Date.parse(saved.expiresAt)-Date.parse(saved.createdAt),30*86400000);
  assert.equal(saved.bytes,undefined);
  await request(other,404,undefined,saved.id);
  await request(outsider,404,undefined,saved.id);
  await pool.query("UPDATE accounts SET admin_scopes=ARRAY['finance'] WHERE id='admin'");
  await request(admin,403,undefined,saved.id);
  await pool.query("UPDATE accounts SET admin_scopes=ARRAY['support'] WHERE id='admin'");
  const result=await request(admin,200,undefined,saved.id);
  assert.equal(result.headers['cache-control'],'private, no-store');
  assert.equal(result.headers['content-type'],'image/png');
  assert.equal(result.rawPayload.toString('base64'),photo.split(',')[1]);
  await request(partner,200,{ticket,photo});
  await request(admin,200,{ticket,photo});
  await request(buyer,409,{ticket,photo});
  order.support.open=false;
  await pool.query("UPDATE orders SET doc=$1 WHERE id='test'",[order]);
  await pool.query("UPDATE ticket_evidence SET expires_at=now() WHERE id=$1",[saved.id]);
  await request(buyer,409,{ticket,photo});
  await request(buyer,404,undefined,saved.id);
  assert.equal((await request(buyer,200)).json().length,2);
  await maintainOrders(pool,{enabled:false},console);
  assert.equal((await pool.query('SELECT id FROM ticket_evidence')).rowCount,2);
});
