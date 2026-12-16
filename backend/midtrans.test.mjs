import {commissionDetails} from './commission.mjs';
import {migrate} from './postgres.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {midtrans} from './midtrans.mjs';
import {createApi} from './api.mjs';
import {testDatabase} from './test-database.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';

// Latihan pembayaran menggunakan respons terkontrol agar perubahan status dapat diuji berulang.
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
      transaction = {...details, actions:[{name:'deeplink-redirect',url:'https://simulator.sandbox.midtrans.com/test'}],transaction_id:'sandbox-id', transaction_status:'pending', payment_type:'gopay', currency:'IDR'};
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
  const config = 'commission-settings';
  assert.equal((await request(config,admin))[0].percentage,5);
  for (const actor of [partner,buyer]) {
    await request(config,actor,{percentage:10},403);
    await request(config,actor,undefined,403);
  }
  for (const percentage of [-1,101,0.123,null,'']) await request(config,admin,{percentage},422);
  const [shop,otherShop] = await request('shops','');
  await request('reports/sales?shop='+otherShop.id,partner,undefined,403);
  await request('reports/sales',buyer,undefined,403);
  assert.equal(shop.automaticQris,true);
  const item = shop.services.find(service=>service.unit!=='kg');
  const order = await request('orders',buyer,{shopId:shop.id,requestId:'central-merchant',items:[{serviceId:item.id,quantity:1}]});
  const path = 'orders/'+order.id;
  assert.equal(order.commissionRate,undefined);
  assert.equal((await request(path,partner)).commissionAmount,0);
  for (const percentage of [0,100,10]) {
    const [version] = await request(config,admin,{percentage});
    assert.equal(version.percentage,percentage);
  }
  assert.equal((await request(path,partner)).commissionRate,5);
  const fresh = await request('orders',buyer,{shopId:shop.id,requestId:'new-rate',
    items:[{serviceId:item.id,quantity:1}],commissionRate:77});
  assert.equal((await request('orders/'+fresh.id,partner)).commissionRate,10);
  await request('orders/'+fresh.id+'/action',buyer,{action:'cancel'});
  assert.equal((await request('orders/'+fresh.id,partner)).commissionAmount,0);
  const act = (cookie,action,fields={},expected=200)=>request(path+'/action',cookie,{action,...fields},expected);
  await act(buyer,'invoice',{bank:'QRIS'},409);
  await act(partner,'accept');
  const invoice = await act(buyer,'invoice',{bank:'QRIS'});
  assert.equal(invoice.payment.provider,'midtrans');
  await act(other,'sync-qris',{},404);
  await act(buyer,'transferred',{},409);
  const link=await request(path+'/simulasi-qris',buyer,{});
  const submit=()=>api.inject({method:'POST',url:link.path,payload:{}});
  assert.equal((await submit()).statusCode,303);
  assert.equal((await submit()).statusCode,303);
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
  assert.equal(receipt.status,'Diterima');
  const ledger=await request('reports/sales?days=7&basis=paid',partner);
  assert.equal(ledger.reduce((sum,row)=>sum+row.amount,0),order.total);
  await act(partner,'intake',{bags:1,label:'JL-TEST',condition:'Baik'});
  await act(partner,'process');
  await request('midtrans/notification','',notification);
  assert.equal((await request(path,buyer)).status,'Diproses');
  await act(partner,'finish');
  await act(partner,'handover',{bags:1,bagCodes:[order.id+'-1']});
  const fee = Math.round(order.total * 0.05);
  const payout={amount:order.total-fee,note:'DEMO-REF'};
  await act(partner,'record-payout',payout,403);
  await act(admin,'record-payout',payout,409);
  await act(buyer,'confirm-completion');
  await act(admin,'record-payout',{...payout,amount:order.total-1},422);
  await act(admin,'record-payout',payout,409);
  const destination={bank:'BNI',number:'9900123456',holder:'Simulasi Mitra'};
  const saved=await api.inject({method:'PATCH',url:'/api/shops/'+shop.id,headers:{cookie:partner},
    payload:{currentPassword:DEMO_PASSWORD,account:destination}});
  assert.equal(saved.statusCode,200,saved.body);
  await act(admin,'record-payout',{...payout,destination:{...destination,number:'9900000000'}},409);
  const recorded=await act(admin,'record-payout',{...payout,destination});
  assert.equal(recorded.payout.amount,payout.amount);
  assert.deepEqual(recorded.payout.destination,{bank:'BNI',lastFour:'3456'});
  await act(admin,'record-payout',payout,409);
  const report = await request('reports/sales',partner);
  assert.deepEqual(report,await request('reports/sales?shop='+shop.id,admin));
  assert.equal(report.reduce((n,r)=>n+r.commission,0),fee);
  assert.equal(report.reduce((n,r)=>n+r.partner,0),payout.amount);
  for (const refund of [1,order.total-1]) {
    await request(path+'/support',buyer,{note:'Periksa cucian'});
    const updated=await request(path+'/support',admin,{note:'Pengembalian',refund});
    assert.equal(updated.availableAmount,0);
    assert.equal(updated.commissionAmount,Math.round(updated.grossAmount*0.05));
    assert.equal(updated.recoveryAmount,payout.amount-updated.netAmount);
    const progress={amount:-refund,note:'Uji refund',phase:'Gagal'};
    await act(partner,'refund-progress',progress,403);
    await act(admin,'refund-progress',progress);
    await act(admin,'record-settlement',{amount:-refund,note:'Pengembalian'},409);
    await act(admin,'refund-progress',{...progress,phase:'Diproses'});
    await act(admin,'record-settlement',{amount:-refund,note:'Pengembalian'});
    await act(admin,'record-payout',payout,409);
  }
  const finalOrder=await request(path,partner);
  assert.equal(finalOrder.netAmount,0);
  assert.equal(finalOrder.commissionAmount,0);
  const pool=db.connect();
  try {
    await pool.query("UPDATE accounts SET admin_scopes=ARRAY['finance'] WHERE username='admin'");
    await request(config,admin,{percentage:1},403);
    await request('reports/sales',admin);
  } finally { await pool.end(); }
});

test('nomor VA dan tagihan Mandiri berasal dari charge sandbox untuk bank yang dipilih', async()=>{
  for(const bank of ['BNI','BCA','BRI','Mandiri']){
    const channel=bank==='Mandiri'?'echannel':'bank_transfer';
    const order={prepaid:true,payment:{bank,channel,reference:'test-'+bank,amount:20000,status:'Menunggu transfer'}};
    let transaction;
    const gateway=midtrans('test-only',false,async(url,options)=>{
      if(options.method==='POST'){
        const body=JSON.parse(options.body);
        assert.equal(body.payment_type,channel);
        if(channel==='bank_transfer')assert.equal(body.bank_transfer.bank,bank.toLowerCase());
        else assert.ok(body.echannel.bill_info2);
        transaction={...body.transaction_details,transaction_id:'sandbox-'+bank,payment_type:channel,currency:'IDR',
          transaction_status:'pending',...(channel==='echannel'?{bill_key:'1234567890',biller_code:'70012'}:{va_numbers:[{bank:bank.toLowerCase(),va_number:'1234567890'}]})};
      }
      return Response.json(transaction?{...transaction,status_code:'200'}:{status_code:'404'});
    });
    await gateway.sync(order,true);
    assert.equal(order.payment.number,'1234567890');
    if(channel==='echannel')assert.equal(order.payment.companyCode,'70012');
    transaction.transaction_status='settlement';
    await gateway.sync(order,false);
    assert.equal(order.payment.status,'Lunas');
  }
});

test('Pembulatan rupiah, batas persentase, refund, dan pembayaran langsung ke toko', () => {
  const order = {status:'Selesai', payment:{provider:'midtrans', status:'Lunas', amount:100010}};
  for (const [rate,expected] of [[0,0],[5,5001],[10,10001],[100,100010],[2.55,2550]]) {
    const details = commissionDetails({...order,commissionRate:rate});
    assert.equal(details.commissionAmount,expected);
    assert.equal(details.availableAmount,100010-expected);
  }
  order.commissionRate=5;
  order.balance={amount:9990,closedAt:'2026-12-01'};
  assert.equal(commissionDetails(order).availableAmount,94510);
  order.balance={amount:-20010,closedAt:'2026-12-02'};
  assert.equal(commissionDetails(order).availableAmount,76000);
  order.payment.status='Menunggu transfer';
  assert.equal(commissionDetails(order).commissionAmount,0);
});

test('Migrasi skema 6 mempertahankan pesanan lama dan dapat diulang', async t => {
  const db=await testDatabase();
  const pool=db.connect();
  t.after(async()=>{await pool.end();await db.close()});
  assert.match((await pool.query('SELECT current_schema() AS s')).rows[0].s,/^jinja_test_/);
  await pool.query('DROP TABLE commission_settings');
  await pool.query('DELETE FROM schema_migrations WHERE version>=7');
  await pool.query(`INSERT INTO orders(id,shop_id,customer_id,request_id,doc)
    SELECT 'old',shops.id,accounts.id,'old', $1::jsonb FROM shops CROSS JOIN accounts
    WHERE accounts.role='customer' LIMIT 1`,
    [{status:'Selesai',payment:{provider:'midtrans',status:'Lunas',amount:100000},
      reservation:{phone:'+62 812-3456-7890'}}]);
  await migrate(pool);
  await migrate(pool);
  const {rows:[{doc}]}=await pool.query("SELECT doc FROM orders WHERE id='old'");
  assert.equal(doc.commissionRate,0);
  assert.equal(doc.netAmount,100000);
  assert.equal(doc.reservation.phone,'081234567890');
  assert.equal((await pool.query('SELECT * FROM commission_settings')).rowCount,1);
});
