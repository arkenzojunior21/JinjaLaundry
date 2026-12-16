import test from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {testDatabase} from './test-database.mjs';

test('Poin demo mengikuti pesanan selesai, kode teman satu kali, pengingat opsional memakai WIB',async t=>{
  const db=await testDatabase();
  const pool=db.connect();
  const app=createApi({pool,demo:true});
  t.after(async()=>{await app.close();await db.close()});
  async function login(username){
    const response=await app.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(response.statusCode,200);
    return response.headers['set-cookie'].split(';')[0];
  }
  async function request(cookie,payload,status=200){
    const response=await app.inject({method:payload?'PATCH':'GET',url:'/api/loyalty',headers:{cookie},payload});
    assert.equal(response.statusCode,status,response.body);
    return response.json();
  }
  const [first,second,partner]=await Promise.all(['pelanggan','pelanggan2','mitra1'].map(login));
  await request(partner,undefined,403);
  const initial=await request(first);
  assert.equal(initial.nextDate,null);
  assert.equal(initial.due,false);
  assert.match(initial.code,/^[A-F0-9]{16}$/);
  await pool.query(`INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES
    ('done','1','pelanggan','a','{"status":"Selesai"}'),
    ('cancel','1','pelanggan','b','{"status":"Dibatalkan"}'),
    ('open','1','pelanggan','c','{"status":"Diproses"}'),
    ('other','1','pelanggan2','d','{"status":"Selesai"}')`);
  assert.equal((await request(first)).points,initial.points+10);
  assert.equal((await request(first)).points,initial.points+10);
  const other=await request(second);
  const invite={action:'refer',code:initial.code.toLowerCase()};
  await request(first,invite,422);
  await request(second,{action:'refer',code:'INVALID'},422);
  assert.equal((await request(second,invite)).linked,true);
  await request(second,invite,409);
  await request(first,{action:'refer',code:other.code},422);
  assert.equal((await request(first)).invited,1);
  await request(second,{action:'reminder',days:1},422);
  const reminder=await request(second,{action:'reminder',days:14});
  const {rows:[{expected}]}=await pool.query("SELECT to_char((now() AT TIME ZONE 'Asia/Jakarta')::date+14,'YYYY-MM-DD') AS expected");
  assert.equal(reminder.nextDate,expected);
  await request(second,{action:'acknowledge'},409);
  await pool.query("UPDATE accounts SET reminder_due='2020-01-01' WHERE id='pelanggan2'");
  assert.equal((await request(second)).due,true);
  assert.equal((await request(second,{action:'acknowledge'})).nextDate,expected);
  assert.equal((await request(second,{action:'reminder',days:null})).nextDate,null);
  const create={action:'plan-create',orderId:'done',days:14};
  await request(second,create,409);
  await request(first,{...create,orderId:'open'},409);
  await request(first,{...create,days:0},422);
  const program=await request(first,create);
  assert.equal(program.plan.nextDate,expected);
  assert.equal(program.nextDate,null);
  await request(first,create,409);
  const manage=(action,status=200)=>request(first,{action,orderId:'done'},status);
  await manage('plan-next',409);
  assert.equal((await manage('plan-pause')).plan.paused,true);
  await pool.query("UPDATE laundry_plans SET due='2020-01-01' WHERE customer_id='pelanggan'");
  assert.equal((await request(first)).plan.due,false);
  assert.equal((await manage('plan-resume')).plan.nextDate,expected);
  await pool.query("UPDATE laundry_plans SET due='2020-01-01' WHERE customer_id='pelanggan'");
  assert.equal((await request(first)).plan.due,true);
  assert.equal((await manage('plan-next')).plan.due,false);
  await request(second,{action:'plan-cancel',orderId:'done'},409);
  assert.equal((await manage('plan-cancel')).plan,null);
  assert.equal((await pool.query("SELECT id FROM orders WHERE customer_id='pelanggan'")).rowCount,3);
});
