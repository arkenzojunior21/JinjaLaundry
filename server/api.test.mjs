import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApi } from './api.mjs';
import { DEMO_PASSWORD } from './database.mjs';

test('isolasi toko, foto, transaksi pesanan, penimbangan dan penyimpanan setelah restart', async t => {
  const dataDir = mkdtempSync(path.join(os.tmpdir(), 'jinja-test-'));
  let server, middleware, base;
  async function start() {
    middleware = createApi({ dataDir });
    server = createServer((req, res) => middleware(req, res, () => { res.statusCode = 404; res.end(); }));
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = 'http://127.0.0.1:' + server.address().port + '/api';
  }
  async function stop() {
    await new Promise(resolve => server.close(resolve));
    middleware.close();
  }
  t.after(async () => { await stop(); rmSync(dataDir, { recursive: true, force: true }); });
  await start();
  async function request(method, route, cookie = '', body, status = 200) {
    const response = await fetch(base + route, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json();
    assert.equal(response.status, status, method + ' ' + route + ' ' + JSON.stringify(result));
    return result;
  }
  async function login(username) {
    const response = await fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: DEMO_PASSWORD }) });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  }
  const [customer, otherCustomer, partner1, partner2, admin] = await Promise.all(
    ['pelanggan','pelanggan2','mitra1','mitra2','admin'].map(login));
  const shops = await request('GET','/shops');
  assert.equal(shops.length, 8);
  const [store] = shops;
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jpGUAAAAASUVORK5CYII=';
  const updated = await request('PATCH','/shops/1',partner1,{photo:'data:image/png;base64,' + png});
  const photo = await fetch(base.replace(/\/api$/, '') + updated.photo);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'), png);
  await request('PATCH','/shops/1',partner2,{name:'Nama lain'},403);
  await request('PATCH','/shops/1',partner1,{photo:'data:image/jpeg;base64,YQ=='},422);
  const after = await request('GET','/shops');
  assert.equal(after[0].photo, updated.photo);
  assert.deepEqual(after.slice(1), shops.slice(1));
  const item = store.services[0];
  const cart = { shopId: store.id, requestId: 'uji-pesanan', items: [{serviceId:item.id, quantity:2.5}] };
  const order = await request('POST','/orders',customer,cart);
  const detail = '/orders/' + order.id;
  assert.equal((await request('POST','/orders',customer,cart)).id, order.id);
  await request('POST','/orders',customer,{...cart,shopId:'2'},409);
  await request('GET',detail,partner2,undefined,404);
  await request('GET',detail,otherCustomer,undefined,404);
  await request('GET',detail,'',undefined,401);
  assert.equal((await request('GET',detail,admin)).shopId, '1');
  await request('PUT','/shops/1/services/' + item.id,partner1,{...item,price:9900});
  assert.equal((await request('GET',detail,customer)).estimatedTotal, 2.5 * item.price);
  const action = (actor, input, expected=200) => request('POST',detail+'/action',actor,input,expected);
  await action(partner1,{action:'accept'},409);
  await action(customer,{action:'invoice',bank:'QRIS'});
  assert.equal((await action(customer,{action:'transferred'})).status,'Menunggu konfirmasi');
  await action(customer,{action:'verify-transfer'},403);
  assert.equal((await action(partner1,{action:'verify-transfer'})).status,'Diterima');
  await action(partner1,{action:'process'},409);
  assert.equal((await action(partner1,{action:'weigh',actualQuantities:{[item.id]:3}})).weightStatus, 'pending');
  await action(customer,{action:'decline'});
  await action(partner1,{action:'process'},409);
  await action(partner1,{action:'weigh',actualQuantities:{[item.id]:2.75}});
  await action(customer,{action:'approve',proposedTotal:3*item.price},409);
  assert.equal((await action(customer,{action:'approve'})).total, Math.round(2.75*item.price));
  await action(partner1,{action:'process'});
  await action(partner1,{action:'finish'});
  const newer = await request('POST','/orders',customer,{...cart,requestId:'uji-baru'});
  assert.equal(newer.total, 2.5 * 9900);
  const otherAction=(actor,input,expected=200)=>request('POST','/orders/'+newer.id+'/action',actor,input,expected);
  await otherAction(partner1,{action:'process'},409);
  await otherAction(customer,{action:'invoice',bank:'BNI'});
  await otherAction(customer,{action:'transferred'});
  await otherAction(partner1,{action:'verify-transfer'});
  await otherAction(partner1,{action:'weigh',actualQuantities:{[item.id]:3}});
  await otherAction(customer,{action:'decline'});
  assert.equal((await otherAction(partner1,{action:'reject',reason:'Berat tidak disetujui'})).status,'Ditolak');
  await request('PATCH','/shops/1/active',admin,{active:false});
  assert.equal((await request('GET','/shops')).length,7);
  await request('GET','/shops/1','',undefined,404);
  await request('POST','/orders',customer,{...cart,requestId:'nonaktif'},409);
  await stop();
  await start();
  assert.equal((await request('GET',detail,customer)).status,'Selesai');
  assert.equal((await request('GET','/shops/1',partner1)).active,false);
  await request('POST','/logout',customer,{});
  await request('GET',detail,customer,undefined,401);
});
