import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {testDatabase} from './test-database.mjs';

test('Cabut sesi milik sendiri dan saring lonceng serta antrean push per akun',async t=>{
  const db=await testDatabase(),pool=db.connect();
  const api=createApi({pool,demo:true,gateway:{enabled:false,sandbox:true}});
  t.after(async()=>{await api.close();await db.close()});
  async function request(cookie,path,method='GET',payload,status=200){
    const res=await api.inject({method,url:'/api/'+path,headers:{cookie},payload});
    assert.equal(res.statusCode,status,path+' '+res.statusCode);
    return res.json();
  }
  async function login(username){
    const res=await api.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(res.statusCode,200);
    return res.headers['set-cookie'].split(';')[0];
  }
  const first=await login('pelanggan'),second=await login('pelanggan'),partner=await login('mitra1');
  const sessions=await request(first,'sessions');
  assert.equal(sessions.length,2);
  assert.equal(sessions.filter(s=>s.current).length,1);
  assert.ok(sessions.every(s=>s.expires>Date.now()&&!('digest' in s)));
  const other='sessions/'+sessions.find(s=>!s.current).public_id;
  await request(partner,other,'DELETE',undefined,404);
  await request(first,other,'DELETE');
  await request(second,'sessions','GET',undefined,401);
  await request('','preferences','GET',undefined,401);
  const defaults={orders:true,production:true,support:true};
  assert.deepEqual(await request(first,'preferences'),defaults);
  await request(first,'preferences','PUT',{...defaults,orders:'false'},422);
  await request(first,'preferences','PUT',{...defaults,account_id:'mitra1'},422);
  await pool.query("INSERT INTO orders(id,customer_id,shop_id,request_id,doc) VALUES('order','pelanggan','1','request','{}')");
  await pool.query("INSERT INTO push_devices(endpoint,subscription,session_digest) SELECT account_id,'{}',digest FROM sessions");
  const event=description=>pool.query("INSERT INTO order_events(order_id,actor,description) VALUES ('order','Uji',$1)",[description]);
  const queued=async account=>(await pool.query('SELECT event_id FROM push_queue WHERE endpoint=$1',[account])).rowCount;
  await event('Laporan pelanggan · Tiket');
  assert.equal(await queued('pelanggan'),1);
  const prefs={orders:true,support:false,production:false};
  assert.deepEqual(await request(first,'preferences','PUT',prefs),prefs);
  assert.equal(await queued('pelanggan'),0);
  await event('Tanggapan · Pesan');
  await event('Produksi · Pencucian');
  await event('Lunas');
  assert.equal(await queued('pelanggan'),1);
  assert.equal(await queued('mitra1'),4);
  assert.deepEqual(await request(first,'preferences'),prefs);
  assert.deepEqual(await request(partner,'preferences'),defaults);
  assert.deepEqual((await request(first,'notifications')).map(n=>n.description),['Lunas']);
  assert.equal((await request(partner,'notifications')).length,4);
  await request(first,'sessions/'+sessions.find(s=>s.current).public_id,'DELETE');
  assert.equal(await queued('pelanggan'),0);
  await request(first,'sessions','GET',undefined,401);
});
