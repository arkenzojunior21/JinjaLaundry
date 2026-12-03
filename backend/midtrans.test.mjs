import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {midtrans} from './midtrans.mjs';
import {createApi} from './api.mjs';
import {testDatabase} from './test-database.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';

test('QRIS merchant pusat: notifikasi, nota pelanggan, dan pencairan per toko', async t => {
  const db = await testDatabase();
  const key = 'test-only';
  let transaction;
  let charges = 0;
  const gateway = midtrans(key, false, async (url, options) => {
    assert.equal(new URL(url).hostname, 'api.sandbox.midtrans.com');
    if (url.endsWith('/charge')) {
      charges++;
      const details = JSON.parse(options.body).transaction_details;
      transaction = {...details, qr_string:'fixture-qr-payload',transaction_id:'sandbox-id', transaction_status:'pending', payment_type:'qris', currency:'IDR'};
    }
    return Response.json(transaction ? {...transaction,status_code:'200'} : {status_code:'404'});
  });
  const api = createApi({pool:db.connect(),gateway});
  t.after(async () => {await api.close(); await db.close()});
  async function login(username) {
    const result = await api.inject({method:'POST',url:'/api/login',payload:{username,password:DEMO_PASSWORD}});
    assert.equal(result.statusCode,200);
    return result.headers['set-cookie'].split(';')[0];
  }
  const [buyer,partner,admin,other] = await Promise.all(['pelanggan','mitra1','admin','pelanggan2'].map(login));
  async function request(url, cookie, payload, expected=200) {
    const result = await api.inject({method:payload?'POST':'GET',url:'/api/'+url,headers:{cookie},payload});
    assert.equal(result.statusCode,expected,result.body);
    return result.json();
  }
  const [shop] = await request('shops','');
  assert.equal(shop.automaticQris,true);
  const item = shop.services.find(service=>service.unit!=='kg');
  const order = await request('orders',buyer,{shopId:shop.id,requestId:'central-merchant',items:[{serviceId:item.id,quantity:1}]});
  const path = 'orders/'+order.id;
  const act = (cookie,action,fields={},expected=200)=>request(path+'/action',cookie,{action,...fields},expected);
  const invoice = await act(buyer,'invoice',{bank:'QRIS'});
  assert.equal(invoice.payment.provider,'midtrans');
  await act(other,'sync-qris',{},404);
  await act(buyer,'transferred',{},409);
  assert.equal((await act(buyer,'sync-qris')).payment.qrPayload,'fixture-qr-payload');
  await act(buyer,'sync-qris');
  assert.equal(charges,1);
  const notification = {order_id:transaction.order_id,status_code:'200',gross_amount:order.total.toFixed(2)};
  await request('midtrans/notification','',notification,403);
  notification.signature_key = createHash('sha512').update(notification.order_id+'200'+notification.gross_amount+key).digest('hex');
  transaction.transaction_status='settlement';
  transaction.gross_amount=1;
  await request('midtrans/notification','',notification,409);
  transaction.gross_amount=order.total;
  await request('midtrans/notification','',notification);
  const receipt=await request(path,buyer);
  assert.equal(receipt.payment.status,'Lunas');
  assert.equal(receipt.payment.qrPayload,undefined);
  assert.equal(receipt.status,'Menunggu konfirmasi');
  await act(partner,'accept');
  const ledger=await request('reports/sales?days=7&basis=paid',partner);
  assert.equal(ledger.reduce((sum,row)=>sum+row.amount,0),order.total);
  await act(partner,'process');
  await request('midtrans/notification','',notification);
  assert.equal((await request(path,buyer)).status,'Diproses');
  await act(partner,'finish');
  await act(partner,'handover');
  const payout={amount:order.total,note:'DEMO-REF'};
  await act(partner,'record-payout',payout,403);
  assert.equal((await act(admin,'record-payout',payout)).payout.amount,order.total);
  await act(admin,'record-payout',payout,409);
});
