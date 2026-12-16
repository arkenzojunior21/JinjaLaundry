import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {testDatabase} from './test-database.mjs';

test('Sumber daya toko memisahkan mitra, memeriksa stok dan mencatat perubahan',async t=>{
  const db=await testDatabase();
  const pool=db.connect();
  const app=createApi({pool,demo:true});
  t.after(async()=>{await app.close();await db.close()});
  async function login(username){
    const response=await app.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(response.statusCode,200);
    return response.headers['set-cookie'].split(';')[0];
  }
  async function request(cookie,method,payload,id='',status=200){
    const response=await app.inject({method,url:'/api/resources'+(id?'/'+id:''),headers:{cookie},payload});
    assert.equal(response.statusCode,status,method+' '+response.body);
    return response.json();
  }
  const [first,second,customer]=await Promise.all(['mitra1','mitra2','pelanggan'].map(login));
  await request(customer,'GET',undefined,'',403);
  const stock={kind:'stock',name:'Deterjen',quantity:1.5,unit:'liter',minimum:1};
  await request(first,'POST',{...stock,quantity:-1},'',422);
  const entry=await request(first,'POST',stock);
  await request(first,'POST',{...stock,name:'deterjen'},'',409);
  assert.deepEqual(await request(second,'GET'),[]);
  await request(second,'PATCH',entry,entry.id,404);
  await request(second,'DELETE',entry,entry.id,404);
  await request(first,'PATCH',{...entry,quantity:-0.1},entry.id,422);
  const next=await request(first,'PATCH',{...entry,quantity:0},entry.id);
  await request(first,'PATCH',entry,entry.id,409);
  await request(first,'DELETE',entry,entry.id,409);
  assert.equal((await request(first,'GET'))[0].quantity,0);
  await request(first,'DELETE',next,next.id);
  const audit=await pool.query("SELECT description FROM activity_log WHERE shop_id='1' AND description LIKE '%Deterjen%'");
  assert.equal(audit.rowCount,3);
  await request(first,'POST',{kind:'rack',name:'A1',status:'Terisi'},'',422);
  await request(first,'POST',{kind:'rack',name:'A1',status:'Terisi',assignment:'JL-10'});
  await request(first,'POST',{kind:'machine',name:'Mesin 1',status:'Perawatan'});
  await request(first,'POST',{kind:'team',name:'Ayu',role:'Kurir',status:'Bertugas',assignment:'Jemput JL-20'});
  const rows=await request(first,'GET');
  assert.equal(rows.length,3);
  assert.equal(rows.find(row=>row.kind==='team').assignment,'Jemput JL-20');
});
