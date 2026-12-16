import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {testDatabase} from './test-database.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';

test('Rekonsiliasi sandbox membandingkan kedua sisi pada tanggal WIB dengan izin keuangan',async t=>{
  const db=await testDatabase(), pool=db.connect(), app=createApi({pool,demo:true});
  t.after(async()=>{await app.close();await db.close()});
  for(const [id,status,time] of [['ok','Lunas','2026-01-01T17:00Z'],['beda','Lunas','2026-01-02T16:59Z'],
    ['internal','Lunas','2026-01-02T00:00Z'],['besok','Lunas','2026-01-02T17:00Z'],['pending','Menunggu transfer',null]]){
    const payment={reference:id,status,verifiedAt:time,provider:'midtrans',sandbox:true,amount:15000};
    await pool.query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES($1,\'1\',\'pelanggan\',$1,$2)',[id,{payment}]);
  }
  async function login(username){
    const r=await app.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    return r.headers['set-cookie'].split(';')[0];
  }
  const admin=await login('admin'),partner=await login('mitra1');
  function check(cookie,rows,day='2026-01-02'){
    return app.inject({method:'POST',url:'/api/reports/reconciliation',headers:{cookie},
      payload:{day,statement:'order_id,gross_amount\n'+rows}});
  }
  const result=await check(admin,'ok,15000.00\nbeda,2000\nexternal,10000\nbesok,15000\npending,15000');
  assert.equal(result.statusCode,200,result.body);
  const {matched,differences}=result.json();
  assert.equal(matched,1);
  assert.deepEqual(Object.fromEntries(differences.map(row=>[row.reference,row.issue])),{
    beda:'Nominal berbeda',besok:'Tanggal verifikasi berbeda',internal:'Hanya di JINJA',
    pending:'Belum lunas di JINJA',external:'Hanya di laporan'});
  assert.equal((await check(admin,'ok,15000\nok,15000')).statusCode,422);
  assert.equal((await check(admin,'','2026-02-31')).statusCode,422);
  assert.equal((await check(partner,'')).statusCode,403);
  await pool.query("UPDATE accounts SET admin_scopes=ARRAY['support'] WHERE username='admin'");
  assert.equal((await check(admin,'')).statusCode,403);
});
