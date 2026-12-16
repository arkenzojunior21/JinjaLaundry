import test from 'node:test';
import assert from 'node:assert/strict';
import {connect,transaction} from './postgres.mjs';
import {checkVisit,estimateQueue,visitSlots} from './slots.mjs';
import {createApi} from './api.mjs';
import {testDatabase} from './test-database.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';

const shop={id:'a',delivery:{start:0,end:2,capacity:2,holidays:'2099-01-02'}};
const date='2099-01-01';
const instant=date+'T00:10:00+07:00';

test('Antrean mengikuti mesin paralel, target berjalan, jam toko, dan usulan jemput',()=>{
  const now=Date.parse(date+'T08:00:00+07:00');
  const items=[{eta:'2 jam'}],calendar={start:8,end:12};
  const idle={status:'Tersedia'},repair={status:'Perawatan'};
  const busy={status:'Dipakai',assignment:'job'};
  const waiting={id:'wait',status:'Diterima',items};
  const processing={id:'job',status:'Diproses',due:'2099-01-01T09:00:00+07:00',items};
  const predict=(machines,jobs=[],arrival=now)=>estimateQueue(machines,jobs,items,calendar,arrival,now);
  assert.equal(predict([]).reason,'unconfigured');
  assert.equal(predict([repair,busy]).reason,'unavailable');
  assert.equal(predict([idle,repair],[waiting]).readyAt,'2099-01-01T05:00:00.000Z');
  assert.equal(predict([idle,idle],[waiting]).readyAt,'2099-01-01T03:00:00.000Z');
  assert.equal(predict([busy],[processing]).readyAt,'2099-01-01T04:00:00.000Z');
  assert.equal(predict([idle,busy],[processing,waiting]).readyAt,'2099-01-01T04:00:00.000Z');
  assert.equal(predict([idle],[waiting,waiting]).readyAt,'2099-01-02T03:00:00.000Z');
  assert.equal(predict([idle],[],now+86400000).readyAt,'2099-01-02T03:00:00.000Z');
});

test('Dua pelanggan memesan slot terakhir bersamaan, hanya mitra dapat mengecualikan pesanan sendiri',async t=>{
  const db=await testDatabase();
  const app=createApi({pool:db.connect(),demo:true,gateway:{enabled:true,sandbox:true}});
  t.after(async()=>{await app.close();await db.close()});
  const request=(method,url,cookie='',payload)=>app.inject({method,url:'/api'+url,headers:{cookie},payload});
  async function login(username){
    const response=await request('POST','/login','',{username,password:DEMO_PASSWORD});
    assert.equal(response.statusCode,200);
    return response.headers['set-cookie'].split(';')[0];
  }
  const [partner,...customers]=await Promise.all(['mitra1','pelanggan','pelanggan2'].map(login));
  const updated=await request('PATCH','/shops/1',partner,{delivery:{area:'Gubeng',fee:5000,start:0,end:2,capacity:1}});
  assert.equal(updated.statusCode,200);
  const service=updated.json().services.find(s=>s.available);
  const estimatePath='/shops/1/estimate?services='+encodeURIComponent(service.id);
  assert.equal((await request('GET',estimatePath)).json().reason,'unconfigured');
  assert.equal((await request('GET',estimatePath+',bad-id')).statusCode,422);
  const machine=await request('POST','/resources',partner,{name:'Mesin privat',kind:'machine',status:'Tersedia'});
  assert.equal(machine.statusCode,200);
  const estimate=(await request('GET',estimatePath)).json();
  assert.equal(estimate.available,1);
  assert.ok(Date.parse(estimate.readyAt)>Date.now());
  assert.deepEqual(Object.keys(estimate).sort(),['available','machines','queue','readyAt']);
  const cart={shopId:'1',method:'pickup',address:'Jalan Gubeng',area:'Gubeng',pickupAt:instant,
    reservation:{contact:'Ayu',phone:'08123456789'},items:[{serviceId:service.id,quantity:1}]};
  const responses=await Promise.all(customers.map((customer,i)=>request('POST','/orders',customer,{...cart,requestId:'visit-'+i})));
  assert.deepEqual(responses.map(r=>r.statusCode).sort(),[200,409]);
  const id=responses.find(r=>r.statusCode===200).json().id;
  const path='/shops/1/slots?date='+date+'&order='+id;
  assert.equal((await request('GET',path)).json().slots[0].remaining,0);
  assert.equal((await request('GET',path,partner)).json().slots[0].remaining,1);
  const confirm=await request('POST','/orders/'+id+'/action',partner,{action:'confirm-pickup',courier:'Rina',scheduledAt:instant});
  assert.equal(confirm.statusCode,200);
  const owner=customers[responses.findIndex(r=>r.statusCode===200)];
  const move=await request('POST','/orders/'+id+'/action',owner,{action:'request-reschedule',scheduledAt:date+'T01:00:00+07:00'});
  assert.equal(move.statusCode,200,move.body);
  assert.equal(move.json().status,'Menunggu jadwal');
  assert.deepEqual((await request('GET',path)).json().slots.map(s=>s.remaining),[1,0]);
  const offer={shopId:'1',items:cart.items,requestId:'promo',voucher:'JINJA10',expectedTotal:Math.round(service.price*0.9)};
  const promo=await request('POST','/orders',owner,offer);
  assert.equal(promo.statusCode,200,promo.body);
  assert.equal(promo.json().total,offer.expectedTotal);
  assert.equal((await request('POST','/orders',owner,{...offer,voucher:undefined})).statusCode,409);
  assert.equal((await request('POST','/orders',owner,{...offer,requestId:'promo-invalid',voucher:'X'})).statusCode,422);
});

test('Tanggal, hari libur, jam tutup, dan waktu lampau divalidasi sebelum cek kapasitas',async()=>{
  await assert.rejects(visitSlots(null,shop,'2099-02-29'),{status:422});
  assert.deepEqual(await visitSlots(null,shop,'2099-01-02'),{closed:true,slots:[]});
  await assert.rejects(checkVisit(null,shop,'2099-01-02T01:00+07:00'),{status:409});
  await assert.rejects(checkVisit(null,shop,date+'T02:00+07:00'),{status:409});
  await assert.rejects(checkVisit(null,shop,'2020-01-01T01:00+07:00'),{status:422});
  await assert.rejects(checkVisit(null,{id:'a'},instant),{status:409});
});

test('Slot WIB berbagi kuota jemput dan antar serta melepas permintaan kedaluwarsa',async()=>{
  const pool=connect();
  try{
    await transaction(pool,async client=>{
      await client.query('CREATE TEMP TABLE orders(id text, shop_id text, doc jsonb) ON COMMIT DROP');
      const insert=(id,status,extras={},store='a')=>client.query('INSERT INTO orders VALUES ($1,$2,$3)',[id,store,{
        status,createdAt:new Date().toISOString(),delivery:{pickupAt:instant,returnAt:'2098-12-31T17:59:00Z'},...extras
      }]);
      await insert('one','Menunggu jadwal');
      await insert('two','Terjadwal diantar',{delivery:{pickupAt:date+'T01:10+07:00',returnAt:'2098-12-31T17:59:00Z'}});
      await insert('three','Dibatalkan');
      await insert('four','Menunggu pembayaran',{payment:{status:'Kedaluwarsa'}});
      await insert('five','Menunggu jadwal',{createdAt:'2020-01-01T10:00Z'});
      await insert('six','Siap dijemput',{},'b');
      await insert('seven','Siap diantar');
      const result=await visitSlots(client,shop,date);
      assert.deepEqual(result.slots,[{time:'00:00',remaining:0},{time:'01:00',remaining:2}]);
      await assert.rejects(checkVisit(client,shop,instant),{status:409});
      await checkVisit(client,shop,instant,'one');
      assert.equal((await visitSlots(client,shop,date,'one')).slots[0].remaining,1);
      await checkVisit(client,{id:'a'},instant,'one');
      await client.query("UPDATE orders SET doc=doc || jsonb_build_object('status','Ditolak') WHERE id='one'");
      await checkVisit(client,shop,instant);
    });
  }finally{await pool.end()}
});
