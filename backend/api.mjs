import {moderation} from './moderation.mjs';
import {startCheckout,conversions} from './conversions.mjs';
import {evidence} from './evidence.mjs';
import {preferences} from './preferences.mjs';
import {loyalty} from './loyalty.mjs';
import {couriers} from './couriers.mjs';
import {metrics} from './metrics.mjs';
import {resources} from './resources.mjs';
import {visitSlots,checkVisit,productionEstimate} from './slots.mjs';
import {reconcileStatement} from './reconciliation.mjs';
import {changeSupport,settleSupportRefund} from './support.mjs';
import {settings, snapshotCommission, updateCommission, publicOrder} from './commission.mjs';
// Alur HTTP JINJA. Cari createApi untuk pintu masuk, route untuk memilih fitur, lalu domain.mjs untuk aturan pesanan.
import {midtrans,sandboxMethods} from './midtrans.mjs';
import {maintainOrders} from './maintenance.mjs';
import {orderList} from './order-list.mjs';
import {accountEmail,emailEnabled,normalizeEmail,signupEmail} from './email.mjs';
import {pushKey,validSubscription,deliverPush} from './push.mjs';
import {renderReceipt,renderSimulator,renderPaymentSuccess} from './public-receipt.mjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {limitAuth,matchesPassword,passwordFields} from './auth.mjs';
import Fastify from 'fastify';
import { transaction } from './postgres.mjs';
import { changeOrder, changeVisit, checkedService, cleanText, fail, makeOrder, mobileNumber, readPhoto } from './domain.mjs';

const sessionName = 'jinja_session';
const lifetime = 7 * 24 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest('hex');

// Notifications are newest first. Keep the history, but only highlight the
// current request for each order. Support conversations have a separate lifecycle.
// Susun pemberitahuan dari riwayat pesanan. Tugas yang masih relevan berbeda bagi pelanggan dan mitra.
function partnerTask(order) {
  if (['Selesai','Ditolak','Dibatalkan'].includes(order.status)) return '';
  if (order.delivery?.proposal) return order.delivery.proposal.by === 'customer' ? 'Tanggapi usulan jadwal' : '';
  if (order.payment?.status === 'Menunggu verifikasi') return 'Periksa transfer pelanggan';
  if (order.status === 'Menunggu konfirmasi') {
    if (order.prepaid && order.payment?.status !== 'Lunas' && (order.delivery || order.payment)) return '';
    return 'Konfirmasi pesanan';
  }
  if (order.status === 'Diterima') {
    if (order.weightStatus === 'pending') return '';
    if (order.items.some(item => item.unit === 'kg') && order.weightStatus !== 'approved') {
      return order.weightStatus === 'declined' ? 'Periksa ulang timbangan' : 'Isi hasil timbangan';
    }
    return 'Mulai proses';
  }
  const tasks = {
    'Menunggu jadwal':'Konfirmasi jadwal jemput',
    'Siap dijemput':'Mulai penjemputan',
    'Dalam penjemputan':'Catat cucian tiba',
    'Siap diantar':'Jadwalkan pengantaran',
    'Terjadwal diantar':'Mulai pengantaran',
    'Dalam pengantaran':'Catat serah terima',
    'Siap diambil':'Catat serah terima'
  };
  return tasks[order.status] || '';
}

function orderNotices(rows, partner) {
  const seen = new Set();
  return rows.map(({payment,weight,supportOpen,proposer,taskOrder,recent,latest:rank,...event})=>{
    const {orderStatus:status,description,orderId}=event;
    const support=/^(Laporan pelanggan|Tanggapan) · /.test(description);
    const key=orderId+(support?'/support':'/order');
    const latest=!seen.has(key);
    seen.add(key);
    let needsAttention=false;
    if(support) {
      needsAttention=partner?supportOpen:description.startsWith('Tanggapan · ');
    } else if(!['Selesai','Ditolak','Dibatalkan'].includes(status)) {
      if(partner) {
        needsAttention=!!partnerTask(taskOrder);
      } else {
        needsAttention=(status==='Menunggu pembayaran' && !['Lunas','Menunggu verifikasi'].includes(payment)) ||
          (status==='Diterima' && weight==='pending') || ['Siap diambil','Sudah diserahkan'].includes(status);
      }
    }
    if(!support&&proposer)needsAttention=proposer===(partner?'customer':'partner');
    return {...event,needsAttention:latest && !!needsAttention,task:latest && partner && !support ? partnerTask(taskOrder) : ''};
  });
}

// Pilih kolom akun yang boleh diterima browser. Hash dan salt hanya diperlukan di server.
function userView(row) {
  return row && { id: row.id, name: row.name, role: row.role, shopId: row.shop_id, username: row.username,...(row.admin_scopes?{scopes:row.admin_scopes}:{}) };
}

// Restore the individual demo covers for shops seeded with the shared placeholder.
function currentShop(doc) {
  if (doc.photo === '/images/courtyard.webp' && /^[1-8]$/.test(doc.id)) {
    return {...doc, photo:`/images/shop-${doc.id}.webp`};
  }
  if (doc.photo === '/images/jinja-mark.svg') return {...doc, photo:'/images/courtyard.webp'};
  return doc;
}

// Pemeriksaan peran tetap dijalankan meski tombol untuk peran lain sudah disembunyikan di layar.
function ensureRole(user, role) {
  if (!user) fail(401, 'Silakan masuk terlebih dahulu.');
  if (role && user.role !== role) fail(403, 'Akses ditolak.');
}

function shopView(shop,user,gateway) {
  const result={...currentShop(shop),automaticQris:gateway.enabled};
  delete result.qris;
  result.payoutSandbox = Boolean(gateway.enabled && gateway.sandbox);
  if(result.address?.startsWith('Lokasi contoh, '))result.address=result.address.slice('Lokasi contoh, '.length);
  const reviewsCatalog = user?.role === 'admin' && (!user.scopes || user.scopes.includes('partners'));
  if (!reviewsCatalog && !(user?.role === 'partner' && user.shopId === shop.id)) { delete result.catalogCorrections; delete result.catalogProposals; }
  if ((user?.role!=='admin' || (user.scopes&&!user.scopes.includes('finance'))) && user?.shopId!==shop.id) {
    if (result.accounts) result.accounts=result.accounts.map(({bank})=>({bank}));
  }
  return result;
}

function reportTransfer(order){
  order.payment.status='Menunggu verifikasi';
  delete order.payment.reviewNote;
  order.payment.reportedAt=new Date().toISOString();
  if(order.prepaid) order.status='Menunggu konfirmasi';
}

function demoQr(order){
  return order?.payment?.demo===true && order.payment.bank==='QRIS' && !order.payment.provider;
}

// Satu permintaan membawa metode HTTP, potongan URL, dan data formulir dalam body.
async function route(client, req, reply, segments, body, demo, gateway) {
  const method = req.method;
  // Saat akan menulis, kunci baris sampai transaksi selesai agar dua petugas tidak menimpa perubahan satu sama lain.
  const readLock = method === 'GET' ? '' : ' FOR UPDATE';
  const query = (sql, ...args) => client.query(sql, args);
  // one mengembalikan baris pertama atau undefined. all mengembalikan daftar, termasuk daftar kosong.
  const one = async (sql, ...args) => (await query(sql, ...args)).rows[0];
  const all = async (sql, ...args) => (await query(sql, ...args)).rows;
  const saveShop = async shop => {
    await query('UPDATE shops SET doc=$1 WHERE id=$2', JSON.stringify(shop), shop.id);
    return shop;
  };
  async function getShop(id) {
    const row = await one('SELECT doc FROM shops WHERE id=$1' + readLock, id);
    if (!row) fail(404, 'Toko tidak ditemukan.');
    return currentShop(row.doc);
  }
  // Periksa hak atas pesanan sebelum mengembalikan detailnya kepada pemanggil.
  async function getOrder(id, user) {
    ensureRole(user);
    const row = await one('SELECT * FROM orders WHERE id=$1' + readLock, id);
    if (!row || (user.role === 'customer' && row.customer_id !== user.id)
        || (user.role === 'partner' && row.shop_id !== user.shopId)) fail(404, 'Pesanan tidak ditemukan.');
    return row.doc;
  }

  // Contoh URL /api/orders/123/action menghasilkan collection orders, id 123 dan resource action.
  const [collection, id, resource, resourceId] = segments;
  // Nomor lengkap dikirim dalam badan permintaan agar tidak masuk URL atau riwayat peramban.
  if(collection==='tracking'){
    if(method!=='POST'||segments.length!==1)fail(404,'Halaman tidak ditemukan.');
    if(Object.keys(body).length!==1||typeof body.id!=='string'||
       !/^JL-[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/i.test(body.id))
      fail(422,'Masukkan nomor pesanan lengkap berawalan JL-.');
    const result=await one("SELECT doc->>'status' AS status FROM orders WHERE id=$1",body.id.toUpperCase());
    if(!result?.status)fail(404,'Nomor pesanan tidak ditemukan.');
    return {status:result.status};
  }
  const includeDemoReviews = !demo && process.env.NODE_ENV !== 'production' && process.env.JINJA_SHOW_DEMO_REVIEWS === '1';
  // Ringkasan bintang untuk kartu toko berbeda dari daftar komentar lengkap di bagian reviews.
  if(collection==='ratings' && segments.length===1 && method==='GET'){
    return all(`SELECT o.shop_id AS "shopId", round(avg(r.rating),1)::float AS average,
      count(*)::int AS count, count(*) FILTER (WHERE r.demo)::int AS "demoCount"
      FROM order_reviews r JOIN orders o ON o.id=r.order_id JOIN shops s ON s.id=o.shop_id
      WHERE NOT r.hidden AND s.doc->>'active'='true' AND (r.demo=$1 OR ($2 AND o.customer_id LIKE 'local-demo-%')) GROUP BY o.shop_id`,demo,includeDemoReviews);
  }
  if(collection==='reviews'&&segments.length===1&&method==='GET'){
    const shop=req.query.shop||null,before=req.query.before||null;
    if(before&&!/^[1-9]\d{0,17}$/.test(before))fail(422,'Halaman ulasan tidak valid.');
    const limit=20;
    const rows=await all(`SELECT r.id,r.rating,r.comment,r.demo,r.created_at,a.name AS author,
      o.shop_id AS "shopId",s.doc->>'name' AS shop,s.doc->>'area' AS area,
      ARRAY(SELECT item->>'name' FROM jsonb_array_elements(o.doc->'items') item) AS services
      FROM order_reviews r JOIN orders o ON o.id=r.order_id JOIN accounts a ON a.id=o.customer_id JOIN shops s ON s.id=o.shop_id
      WHERE NOT r.hidden AND s.doc->>'active'='true' AND (r.demo=$1 OR ($5 AND o.customer_id LIKE 'local-demo-%')) AND ($2::text IS NULL OR o.shop_id=$2)
      AND ($3::bigint IS NULL OR (r.created_at,r.id)<(SELECT created_at,id FROM order_reviews WHERE id=$3::bigint))
      ORDER BY r.created_at DESC,r.id DESC LIMIT $4`,demo,shop,before,limit+1,includeDemoReviews);
    return {reviews:rows.slice(0,limit),next:rows.length>limit?rows[limit-1].id:null};
  }
  // Ponsel yang memindai QR simulasi membawa token pada URL. Jangan menganggap pemindai punya sesi pelanggan.
  if(collection==='simulasi-qris' && segments.length===2 && ['GET','POST'].includes(method)){
    const row=await one('SELECT doc FROM orders JOIN demo_qris_links l ON l.order_id=orders.id WHERE l.token=$1 FOR UPDATE OF orders',id);
    const order=row?.doc, payment=order?.payment;
    if(!payment?.sandbox || payment.channel!=='gopay' || !gateway.sandbox) fail(404,'Tautan pembayaran tidak tersedia.');
    reply.header('Referrer-Policy','same-origin').header('X-Robots-Tag','noindex, nofollow');
    if(payment.status==='Menunggu transfer' && (method==='POST'||req.query.kembali==='1')){
      const origin=process.env.PUBLIC_ORIGIN || req.protocol+'://'+req.headers.host;
      const callback=new URL('/api/simulasi-qris/'+id+'/?kembali=1',origin);
      try {
        await gateway.sync(order,method==='POST',callback.href);
      } catch(error){
        if(error.status!==503)throw error;
        return reply.code(503).type('text/html; charset=utf-8').send(renderSimulator(order,'Layanan pembayaran belum dapat dihubungi. Coba lagi.'));
      }
      await query('UPDATE orders SET doc=$1 WHERE id=$2',updateCommission(order),order.id);
      if(payment.status==='Lunas')await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',order.id,'Midtrans Sandbox','Pembayaran simulasi terverifikasi');
      if(method==='POST' && payment.status==='Menunggu transfer' && payment.checkoutUrl)
        return reply.redirect(payment.checkoutUrl,303);
    }
    reply.type('text/html; charset=utf-8');
    if(method==='GET' && req.headers.accept==='application/json')return reply.type('application/json').send({status:payment.status});
    if(payment.status==='Lunas')return req.query.nota==='1'?renderReceipt(order):renderPaymentSuccess(order);
    return renderSimulator(order,req.query.kembali==='1'?'Menunggu konfirmasi Midtrans.':'',req.query.kembali==='1');
  }
  // Tautan nota publik mempunyai jalur akses terpisah dari nota di akun pelanggan.
  if(collection==='nota' && segments.length===2 && method==='GET'){
    const row=await one('SELECT doc FROM orders JOIN receipt_links ON orders.id=receipt_links.order_id WHERE token=$1 AND expires_at>now()',id);
    if(!row) fail(404,'Nota tidak ditemukan.');
    reply.type('text/html; charset=utf-8').header('Referrer-Policy','no-referrer').header('X-Robots-Tag','noindex, nofollow');
    return renderReceipt(row.doc);
  }
  const token = req.headers.cookie?.split(/;\s*/).find(p => p.startsWith(sessionName + '='))?.slice(sessionName.length + 1);
  const user = token ? userView((await one(`
    SELECT a.* FROM accounts a JOIN sessions s ON a.id=s.account_id
    WHERE s.digest=$1 AND s.expires>$2 AND NOT a.suspended`, digest(token), Date.now()))) : null;
  const updateCookie = (value, seconds) => reply.header('Set-Cookie',
    sessionName + '=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + seconds + (process.env.NODE_ENV === 'production' ? '; Secure' : ''));

  const recordActivity = (shopId, description, orderId = null) => query(
    'INSERT INTO activity_log(actor_id,shop_id,description,order_id) VALUES ($1,$2,$3,$4)',
    user.id,shopId,description,orderId
  );
  if(collection==='couriers'&&segments.length<=2){
    ensureRole(user);
    if(!['partner','courier'].includes(user.role))fail(403,'Akses ditolak.');
    return couriers(client,user,method,id,body,recordActivity);
  }
  if(user?.role==='courier'){
    if(method==='GET'&&collection==='shops'&&!id)return [];
    if(segments.length!==1||!['me','logout','change-password'].includes(collection))fail(403,'Gunakan daftar tugas kurir.');
  }
  if(user?.role==='admin'&&user.scopes){
    let required=[];
    if(['accounts','privacy-requests'].includes(collection)) required=['access'];
    if(collection==='shops'&&method!=='GET')required=['partners'];
    if(collection==='reports')required=['finance'];
    if(['operations','activity'].includes(collection))required=['support','finance'];
    if(collection==='orders'){
      required=method==='GET'?['support','finance']:['support'];
      if(body.refund||['record-settlement','refund-progress','record-payout'].includes(body.action))required=['finance'];
      if(resource==='support'&&method==='POST')required=body.refund?['finance']:['support'];
      if(resource==='receipt-link')required=['support'];
    }
    if(required.length&&!required.some(scope=>user.scopes.includes(scope)))fail(403,'Wewenang admin tidak mencakup tindakan ini.');
  }
  if(collection==='reports'&&id==='reconciliation'&&segments.length===2&&method==='POST'){
    ensureRole(user,'admin');
    return reconcileStatement(client,body);
  }
  if(collection==='reports'&&id==='metrics'&&segments.length===2&&method==='GET'){
    ensureRole(user);
    return metrics(client,user,req.query);
  }
  if(collection==='moderation'&&segments.length<=2){
    ensureRole(user,'admin');
    return moderation(client,user,method,id,req.query,body,recordActivity);
  }
  if(collection==='checkout-start'&&!id&&method==='POST'){
    ensureRole(user,'customer');
    return startCheckout(client,user);
  }
  if(collection==='reports'&&id==='conversions'&&segments.length===2&&method==='GET'){
    ensureRole(user,'admin');
    return conversions(client,user,req.query);
  }
  if(collection==='loyalty'&&!id){
    ensureRole(user,'customer');
    return loyalty(client,user.id,method,body);
  }
  if(collection==='preferences'&&segments.length===1&&['GET','PUT'].includes(method)){
    ensureRole(user);
    return preferences(client,user,method,body);
  }
  if(collection==='resources'&&segments.length<=2){
    ensureRole(user,'partner');
    return resources(client,user.shopId,method,id,body,recordActivity);
  }
  if (collection === 'commission-settings' && !id && ['GET','POST'].includes(method)) {
    ensureRole(user, 'admin');
    return settings(client, user, method, body);
  }
  function orderView(order){
    updateCommission(order);
    if(order.delivery?.position && (!['Dalam penjemputan','Dalam pengantaran'].includes(order.status) || Date.parse(order.delivery.position.at)<Date.now()-900000))delete order.delivery.position;
    if (user.role === 'customer') {
      const view=publicOrder(order);
      if(order.status==='Menunggu pembayaran' && (!order.payment||order.payment.status==='Kedaluwarsa'))
        view.paymentMethods=[...(gateway.enabled&&gateway.sandbox?sandboxMethods(order.total):[]),'Bayar di tempat'];
      return view;
    }
    if(user.role==='partner')return {...order,task:partnerTask(order)};
    if(user?.role!=='admin'||!user.scopes)return order;
    const view={...order};
    if(!user.scopes.includes('support')){
      delete view.reservation;
      if(view.delivery)view.delivery={area:view.delivery.area,fee:view.delivery.fee};
      delete view.intake;
      view.hideEvidence=true;
    }
    if(!user.scopes.includes('finance')){
      if(view.payment)view.payment={status:view.payment.status,amount:view.payment.amount,bank:view.payment.bank,provider:view.payment.provider,sandbox:view.payment.sandbox};
      if(view.balance)view.balance={amount:view.balance.amount,closedAt:view.balance.closedAt};
      if(view.payout)view.payout={amount:view.payout.amount,gross:view.payout.gross};
      delete view.adjustmentHistory;
      return publicOrder(view);
    }
    return view;
  }
  // Permintaan privasi masuk ke antrean agar pengelola bisa menindaklanjutinya.
  if(collection==='privacy-requests'){
    ensureRole(user);
    if(!id&&method==='GET')return all(`SELECT r.id,r.kind,r.note,r.response,r.created_at,a.username FROM privacy_requests r JOIN accounts a ON a.id=r.account_id
      WHERE ($1::boolean OR account_id=$2) ORDER BY (resolved_at IS NULL) DESC,r.id DESC LIMIT 100`,user.role==='admin',user.id);
    if(!id&&method==='POST'){
      if(!['Koreksi','Penghapusan','Bantuan akun'].includes(body.kind))fail(422,'Periksa jenis permintaan.');
      const result=await query('INSERT INTO privacy_requests(account_id,kind,note) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',user.id,body.kind,cleanText(body.note,'permintaan',600));
      if(!result.rowCount)fail(409,'Permintaan sejenis masih terbuka.');
      return {ok:true};
    }
    if(id&&method==='PATCH'){
      ensureRole(user,'admin');
      const result=await query('UPDATE privacy_requests SET resolved_at=now(),response=$2 WHERE id::text=$1 AND resolved_at IS NULL',id,cleanText(body.response,'tanggapan',600));
      if(!result.rowCount)fail(409,'Permintaan sudah ditutup atau tidak ditemukan.');
      return {ok:true};
    }
  }
  if(collection==='signup-code'&&segments.length===1&&method==='POST')
    return signupEmail(client,normalizeEmail(body.email),null,true);
  if(collection==='email-status'&&method==='GET'){
    const row=user&&await one('SELECT primary_email,(SELECT email FROM email_challenges WHERE account_id=$1 AND expires_at>now()) AS pending_email FROM accounts WHERE id=$1',user.id);
    return {enabled:emailEnabled(),mailpit:process.env.NODE_ENV!=='production'&&process.env.SMTP_URL==='smtp://127.0.0.1:1025',email:row?.primary_email||null,pending:row?.pending_email||null};
  }
  if(collection==='operations'&&segments.length===1&&method==='GET'){
    ensureRole(user,'admin');
    const row=await one(`SELECT
      count(*) FILTER(WHERE doc->'payment'->>'provider'='midtrans' AND doc->'payment'->>'status'='Menunggu transfer' AND (doc->>'createdAt')::timestamptz<now()-interval '1 day')::int AS gateway,
      count(*) FILTER(WHERE doc->'payment'->>'status'='Menunggu verifikasi' AND coalesce(doc->'payment'->>'reportedAt',doc->>'createdAt')::timestamptz<now()-interval '1 day')::int AS transfers,
      count(*) FILTER(WHERE doc->>'status' IN ('Diterima','Diproses') AND (doc->>'dueAt')::timestamptz<now())::int AS late,
      count(*) FILTER(WHERE doc->>'weightStatus'='pending' AND coalesce(doc->>'weighedAt',doc->>'createdAt')::timestamptz<now()-interval '1 day')::int AS approvals,
      (SELECT count(*)::int FROM push_queue WHERE attempts>=6) AS notifications FROM orders`);
    return row;
  }
  if(['request-email','verify-email','request-recovery'].includes(collection)&&method==='POST'&&segments.length===1)
    return accountEmail(client,user,collection,body,matchesPassword);
  // Langganan push menghubungkan akun dengan perangkat yang menerima notifikasi.
  if(collection==='push' && segments.length===1){
    ensureRole(user);
    if(method==='GET')return {key:pushKey()};
    if(method==='POST'){
      if(!pushKey())fail(503,'Pengiriman notifikasi belum dikonfigurasi.');
      if(!validSubscription(body))fail(422,'Perangkat notifikasi tidak dikenali.');
      await query('INSERT INTO push_devices(endpoint,subscription,session_digest) VALUES($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET subscription=excluded.subscription,session_digest=excluded.session_digest',body.endpoint,{endpoint:body.endpoint,keys:body.keys},digest(token));
      return {ok:true};
    }
    if(method==='DELETE'){await query('DELETE FROM push_devices WHERE session_digest=$1',digest(token));return {ok:true}}
  }
  if(collection==='sessions'){
    ensureRole(user);
    if(!id && method==='GET')return all('SELECT public_id,created_at,expires::float8 AS expires,digest=$2 AS current FROM sessions WHERE account_id=$1 AND expires>$3 ORDER BY created_at DESC',user.id,digest(token),Date.now());
    if(segments.length===2 && method==='DELETE'){
      const deleted=await query('DELETE FROM sessions WHERE account_id=$1 AND public_id::text=$2 RETURNING digest',user.id,id);
      if(!deleted.rowCount)fail(404,'Sesi tidak ditemukan.');
      if(deleted.rows[0].digest===digest(token))updateCookie('',0);
      return {ok:true};
    }
  }
  if(collection==='accounts' && id && resource==='suspended' && segments.length===3 && method==='PATCH'){
    ensureRole(user,'admin');
    const target=await one('SELECT id,role,shop_id FROM accounts WHERE id=$1 FOR UPDATE',id);
    if(!target)fail(404,'Akun tidak ditemukan.');
    if(target.role==='admin' || typeof body.suspended!=='boolean')fail(422,'Pilih akun pelanggan atau mitra.');
    const reason=cleanText(body.reason,'alasan perubahan akses',200);
    await query('UPDATE accounts SET suspended=$1 WHERE id=$2',body.suspended,id);
    if(body.suspended)await query('DELETE FROM sessions WHERE account_id=$1',id);
    if(body.suspended && target.shop_id){
      const shop=await getShop(target.shop_id);
      await saveShop({...shop,active:false});
    }
    await query('INSERT INTO account_events(account_id,actor,description) VALUES($1,$2,$3)',id,user.id,(body.suspended?'Dibekukan · ':'Diaktifkan · ')+reason);
    return {ok:true};
  }
  // Pemberitahuan transaksi dari penyedia pembayaran masuk di sini, terpisah dari klik bayar di browser.
  if (collection==='midtrans' && id==='notification' && segments.length===2 && method==='POST') {
    if (!gateway.signed(body)) fail(403,'Notifikasi pembayaran tidak sah.');
    const match=/^(JL-[A-Z0-9-]+)_Q[0-9]+$/.exec(body.order_id);
    if (!match) fail(404,'Referensi QRIS tidak dikenal.');
    const row=await one('SELECT doc FROM orders WHERE id=$1 FOR UPDATE',match[1]);
    if (row?.doc.payment?.provider!=='midtrans') fail(404,'Pesanan QRIS tidak ditemukan.');
    const order=row.doc;
    if (order.payment.reference===body.order_id) {
      const prior=order.payment.status;
      await gateway.sync(order,false);
      await query('UPDATE orders SET doc=$1 WHERE id=$2',updateCommission(order),order.id);
      if(prior!==order.payment.status)await query("INSERT INTO order_events(order_id,actor,description) VALUES($1,'Midtrans',$2)",order.id,order.payment.status);
    }
    return {ok:true};
  }
  if (collection === 'activity' && segments.length === 1 && method === 'GET') {
    ensureRole(user,'admin');
    const before = req.query.before;
    if (before !== undefined && (typeof before !== 'string' || !/^[1-9][0-9]{0,17}$/.test(before)))
      fail(422,'Penanda halaman tidak valid.');
    const rows = await all(`
      SELECT l.id,l.occurred_at,l.order_id,l.description,a.username,s.doc->>'name' AS shop
      FROM activity_log l JOIN accounts a ON a.id=l.actor_id JOIN shops s ON s.id=l.shop_id
      WHERE ($1::bigint IS NULL OR l.id<$1) ORDER BY l.id DESC LIMIT 51
    `, before ?? null);
    return {entries:rows.slice(0,50),next:rows.length>50 ? rows[49].id : null};
  }

  // OrderBell.tsx meminta data ini untuk memperbarui indikator lonceng.
  if (segments.length === 1 && collection === 'notifications' && method === 'GET') {
    ensureRole(user);
    if (!['customer','partner'].includes(user.role)) fail(403,'Akses ditolak.');
    const partner = user.role === 'partner';
    const owner = partner ? 'o.shop_id' : 'o.customer_id';
    const events=await all(`WITH ranked AS (SELECT e.id,e.order_id AS "orderId",e.at,e.description,o.doc AS "taskOrder", row_number() OVER (ORDER BY e.id DESC) AS recent,
        row_number() OVER (PARTITION BY e.order_id,(e.description ~ '^(Laporan pelanggan|Tanggapan) · ') ORDER BY e.id DESC) AS latest, o.doc->>'status' AS "orderStatus",
        o.doc->'payment'->>'status' AS payment, o.doc->>'weightStatus' AS weight,
        (o.doc->'support'->>'open')='true' AS "supportOpen",o.doc->'delivery'->'proposal'->>'by' AS proposer
      FROM order_events e JOIN orders o ON o.id=e.order_id
      WHERE ${owner}=$1 AND notification_enabled($2,e.description)) SELECT * FROM ranked WHERE recent<=20 OR latest=1 ORDER BY id DESC`,partner ? user.shopId : user.id,user.id);
    return orderNotices(events,partner).filter((notice,index)=>index<20 || notice.needsAttention);
  }
  // Saat halaman dimuat ulang, frontend memeriksa sesi lewat /api/me.
  if (segments.length === 1 && collection === 'me' && method === 'GET') return { user: user || null, demo };
  if (segments.length === 1 && collection === 'accounts' && method === 'GET') {
    if (!demo || req.query.managed === '1') {
      ensureRole(user, 'admin');
      return (await all('SELECT id,name,role,shop_id,username,suspended FROM accounts ORDER BY username')).map(row=>({...userView(row),suspended:row.suspended}));
    }
    return (await all('SELECT id,name,role,shop_id,username FROM accounts WHERE id=username ORDER BY username')).map(userView);
  }
  // Pendaftaran dan login memakai masukan serupa. Pembuatan akun hanya terjadi pada cabang pendaftaran.
  if (segments.length === 1 && ['register','register-partner','login'].includes(collection) && method === 'POST') {
    const username = cleanText(body.username, 'nama pengguna atau email', collection==='login'?254:80).toLowerCase();
    const password = body.password;
    if (typeof password !== 'string' || !password.length || password.length > 200) fail(422,'Kata sandi tidak valid.');
    let row;
    if (collection !== 'login') {
      const name = cleanText(body.name,'nama lengkap',80);
      if (!/^[a-z0-9_]{3,40}$/.test(username) || password.trim().length < 8) fail(422,'Gunakan nama pengguna yang valid dan kata sandi minimal 8 karakter.');
      const email = normalizeEmail(body.email);
      await signupEmail(client,email,body.code);
      let shopId = null;
      // Pendaftaran mitra juga memerlukan identitas toko yang akan dihubungkan ke akunnya.
      if (collection === 'register-partner') {
        const lat = body.lat, lng = body.lng;
        if (!Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lng) || Math.abs(lng)>180) fail(422,'Periksa koordinat toko.');
        shopId = randomUUID();
        const shop = {id:shopId,name:cleanText(body.store,'nama toko'),area:cleanText(body.area,'area'),
          address:cleanText(body.address,'alamat',160),hours:cleanText(body.hours,'jam buka'),lat,lng,
          photo:'/images/courtyard.webp',active:false,pendingReview:true,services:[]};
        await query('INSERT INTO shops(id,doc) VALUES ($1,$2)', shopId,JSON.stringify(shop));
      }
      const {salt,hash}=await passwordFields(password);
      try {
        const saved = await query('INSERT INTO accounts(id,username,name,role,shop_id,salt,hash,primary_email,verified_email) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8) ON CONFLICT(username) DO NOTHING RETURNING *', randomUUID(),username,name,shopId?'partner':'customer',shopId,salt,hash,email);
        if (!saved.rowCount) fail(409,'Nama pengguna sudah digunakan.');
        row=saved.rows[0];
      } catch(error) {
        if(['accounts_primary_email_unique','accounts_verified_email_unique'].includes(error.constraint)) fail(409,'Email sudah digunakan.');
        throw error;
      }
    } else {
      row=await one(username.includes('@')?'SELECT * FROM accounts WHERE lower(primary_email)=$1 FOR UPDATE':'SELECT * FROM accounts WHERE username=$1 FOR UPDATE',username);
      // Kata sandi yang cocok belum cukup jika akun dibekukan.
      if (!await matchesPassword(password,row) || row.suspended) fail(401,'Nama pengguna atau kata sandi keliru.');
      if (!row.hash.startsWith('s2:')) {
        const {salt,hash}=await passwordFields(password);
        await query('UPDATE accounts SET salt=$1,hash=$2 WHERE id=$3',salt,hash,row.id);
      }
    }
    const newToken = randomBytes(32).toString('hex');
    if (token) await query('DELETE FROM sessions WHERE digest=$1', digest(token));
    await query('DELETE FROM sessions WHERE expires<=$1', Date.now());
    // Simpan sidik token di tabel sessions. Browser mengirim token melalui cookie pada permintaan berikutnya.
    await query('INSERT INTO sessions VALUES ($1,$2,$3)', digest(newToken), row.id, Date.now() + lifetime * 1000);
    updateCookie(newToken, lifetime);
    return { user: userView(row) };
  }
  // Bedakan ganti sandi saat masih login dengan pemulihan memakai bukti reset.
  if (segments.length===1 && ['change-password','reset-password'].includes(collection) && method==='POST') {
    const reset=collection==='reset-password';
    if (!reset) ensureRole(user);
    const {currentPassword,newPassword}=body;
    if (typeof newPassword!=='string' || newPassword.trim().length<8 || newPassword.length>200 || (!reset && currentPassword===newPassword))
      fail(422,'Pilih kata sandi baru yang berbeda, antara 8 dan 200 karakter.');
    let accountId=user?.id;
    if (reset) {
      const invalid=()=>fail(403,'Kode pemulihan keliru atau kedaluwarsa.');
      if (typeof body.code!=='string' || !/^[a-f0-9]{64}$/.test(body.code)) invalid();
      const fingerprint=digest(body.code);
      const target=await one('SELECT account_id FROM password_resets WHERE digest=$1 AND expires_at>now()',fingerprint);
      if (!target) invalid();
      accountId=target.account_id;
      await query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',accountId);
      const used=await query('DELETE FROM password_resets WHERE account_id=$1 AND digest=$2 AND expires_at>clock_timestamp()',accountId,fingerprint);
      if (!used.rowCount) invalid();
    } else {
      const row=await one('SELECT * FROM accounts WHERE id=$1 FOR UPDATE',accountId);
      if (typeof currentPassword!=='string' || currentPassword.length>200 || !await matchesPassword(currentPassword,row))
        fail(403,'Kata sandi saat ini keliru.');
      await query('DELETE FROM password_resets WHERE account_id=$1',accountId);
    }
    const {salt,hash}=await passwordFields(newPassword);
    await query('UPDATE accounts SET salt=$1,hash=$2 WHERE id=$3',salt,hash,accountId);
    await query('DELETE FROM sessions WHERE account_id=$1',accountId);
    await query('INSERT INTO account_events(account_id,actor,description) VALUES($1,$2,$3)',accountId,reset?'Pemulihan':accountId,reset?'Akun dipulihkan':'Kata sandi diubah');
    if (token && user?.id!==accountId) await query('DELETE FROM sessions WHERE digest=$1',digest(token));
    updateCookie('',0);
    return {user:null};
  }
  // Hapus sesi server ketika keluar agar cookie lama tidak bisa melanjutkan sesi tersebut.
  if (segments.length === 1 && collection === 'logout' && method === 'POST') {
    if (token) await query('DELETE FROM sessions WHERE digest=$1', digest(token));
    updateCookie('', 0);
    return { user: null };
  }
  // Direktori membaca daftar toko. Perubahan katalog ditangani oleh cabang dengan id toko dan jenis sumber daya.
  if (collection === 'shops') {
    if (!id && method === 'GET') {
      return (await all('SELECT doc FROM shops ORDER BY sequence')).map(row => shopView(row.doc,user,gateway))
        .filter(shop => shop.active || user?.role === 'admin' || user?.shopId === shop.id);
    }
    if (id) {
      const shop = await getShop(id);
      if (method === 'GET' && !shop.active && user?.shopId !== id && user?.role !== 'admin') fail(404, 'Toko tidak ditemukan.');
      if(segments.length===3 && resource==='slots' && method==='GET')return visitSlots(client,shop,req.query.date,user?.shopId===id?req.query.order:undefined);
      if(segments.length===3 && resource==='estimate' && method==='GET')return productionEstimate(client,shop,req.query);
      if (segments.length === 2 && method === 'GET') return shopView(shop,user,gateway);
      if (segments.length === 3 && resource === 'photo' && method === 'GET') {
        const photo = await one('SELECT * FROM photos WHERE shop_id=$1', id);
        if (!photo) fail(404, 'Foto tidak ditemukan.');
        reply.header('Content-Type', photo.mime);
        return Buffer.from(photo.bytes);
      }
      if (segments.length === 3 && resource === 'active' && method === 'PATCH') {
        ensureRole(user, 'admin');
        if (typeof body.active !== 'boolean') fail(422, 'Status toko tidak valid.');
        if (shop.active !== body.active) await recordActivity(id,body.active?'Toko diaktifkan':'Toko dinonaktifkan');
        if (body.active && shop.pendingReview && (!shop.services.some(s=>s.available) || !(shop.accounts?.length || gateway.enabled)))
          fail(409,'Lengkapi layanan dan pengaturan pembayaran sebelum menyetujui toko.');
        return saveShop({ ...shop, pendingReview:shop.pendingReview && !body.active, active: body.active });
      }
      if(resource==='catalog-proposals' && segments.length===3 && method==='POST'){
        ensureRole(user,'partner');
        if(user.shopId!==id)fail(403,'Anda hanya dapat mengelola toko sendiri.');
        if(!['Kategori','Jenis layanan'].includes(body.kind))fail(422,'Pilih jenis pengajuan.');
        const proposal={id:randomUUID(),kind:body.kind,name:cleanText(body.name,'nama usulan',80),
          reason:cleanText(body.reason,'alasan',500),status:'Menunggu tinjauan'};
        (shop.catalogProposals??=[]).unshift(proposal);
        await saveShop(shop);
        return proposal;
      }
      if(resource==='catalog-proposals' && segments.length===4 && method==='PATCH'){
        ensureRole(user,'admin');
        const proposal=shop.catalogProposals?.find(item=>item.id===resourceId);
        if(!proposal)fail(404,'Pengajuan tidak ditemukan.');
        if(proposal.status!=='Menunggu tinjauan')fail(409,'Pengajuan sudah ditinjau.');
        if(!['Disetujui','Ditolak'].includes(body.status))fail(422,'Pilih keputusan.');
        proposal.status=body.status;
        await saveShop(shop);
        return proposal;
      }
      if (resource === 'catalog-corrections' && segments.length === 3 && method === 'POST') {
        ensureRole(user, 'admin');
        const note = cleanText(body.note, 'catatan koreksi', 500);
        const correction = {id:randomUUID(), note, createdBy:user.id, createdAt:new Date().toISOString()};
        (shop.catalogCorrections ??= []).unshift(correction);
        await saveShop(shop);
        return correction;
      }
      ensureRole(user, 'partner');
      if (user.shopId !== id) fail(403, 'Anda hanya dapat mengelola toko sendiri.');
      if (resource === 'catalog-corrections' && segments.length === 4 && method === 'PATCH') {
        const correction = shop.catalogCorrections?.find(entry => entry.id === resourceId);
        if (!correction) fail(404, 'Permintaan koreksi tidak ditemukan.');
        if (correction.response) fail(409, 'Permintaan ini sudah ditanggapi.');
        correction.response = cleanText(body.response, 'tanggapan mitra', 500);
        correction.respondedBy = user.id;
        correction.respondedAt = new Date().toISOString();
        await saveShop(shop);
        return correction;
      }
      if (segments.length === 2 && method === 'PATCH') {
        if (body.qris !== undefined) fail(422,'QRIS pelanggan dikelola melalui Midtrans.');
        if (body.account !== undefined) {
          const password=body.currentPassword;
          if (typeof password!=='string' || !password.length || password.length>200)
            fail(403,'Konfirmasi kata sandi untuk mengubah rekening pencairan.');
          const owner=await one('SELECT salt,hash FROM accounts WHERE id=$1 FOR SHARE',user.id);
          if (!await matchesPassword(password,owner)) fail(403,'Konfirmasi kata sandi keliru.');
        }
        for (const key of ['name','area','address','hours']) {
          if (body[key] !== undefined) shop[key] = cleanText(body[key], key, 160);
        }
        if (body.delivery !== undefined) {
          if(body.delivery===null) delete shop.delivery;
          else {
            const fee=body.delivery.fee;
            if(!Number.isSafeInteger(fee)||fee<0||fee>1000000) fail(422,'Periksa ongkir pulang-pergi.');
            const {start=0,end=24,capacity=100,holidays=''}=body.delivery;
            if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>24||start>=end||
               !Number.isInteger(capacity)||capacity<1||capacity>1000||typeof holidays!=='string'||holidays.length>1500||
               holidays.split(',').some(d=>d.trim()&&!/^\d{4}-\d{2}-\d{2}$/.test(d.trim())))fail(422,'Periksa jam, kapasitas, dan tanggal libur layanan.');
            shop.delivery={area:cleanText(body.delivery.area,'area layanan',160),fee,start,end,capacity,holidays};
          }
        }
        if (body.account !== undefined) {
          const {bank,number,holder} = body.account || {};
          if (!['BNI','BCA','Mandiri'].includes(bank) || !/^\d{8,20}$/.test(String(number))) fail(422,'Periksa bank dan nomor rekening.');
          const account = {bank,number:String(number),holder:cleanText(holder,'nama pemilik rekening',100)};
          const prior = shop.accounts?.find(a=>a.bank===bank);
          if (prior?.number !== account.number || prior?.holder !== account.holder) {
            await recordActivity(id,'Rekening '+bank+(prior?' diganti':' ditambahkan')+' · akhir '+account.number.slice(-4));
          }
          shop.accounts = [...(shop.accounts || []).filter(a=>a.bank!==bank),account];
        }
        if (body.photo !== undefined) {
          const photo = readPhoto(body.photo);
          (await query(`INSERT INTO photos VALUES ($1,$2,$3,$4) ON CONFLICT(shop_id) DO UPDATE
            SET digest=excluded.digest, mime=excluded.mime, bytes=excluded.bytes`, id, photo.digest, photo.mime, photo.bytes));
          shop.photo = '/api/shops/' + id + '/photo?v=' + photo.digest.slice(0,16);
        }
        return saveShop(shop);
      }
      // POST menambah layanan. PUT di bawah menargetkan id layanan yang sudah ada.
      if (resource === 'services' && segments.length === 3 && method === 'POST') {
        shop.services.push(checkedService(body, randomUUID()));
        return saveShop(shop);
      }
      if (resource === 'services' && segments.length === 4 && method === 'PUT') {
        const i = shop.services.findIndex(s => s.id === resourceId);
        if (i < 0) fail(404, 'Layanan tidak ditemukan.');
        shop.services[i] = checkedService(body, resourceId);
        return saveShop(shop);
      }
    }
  }
  // Laporan penjualan memakai cakupan akses dan periode yang diminta dari SalesReport.tsx.
  if (collection === 'reports' && id === 'sales' && segments.length === 2 && method === 'GET') {
    ensureRole(user);
    if (!['partner','admin'].includes(user.role)) fail(403,'Akses ditolak.');
    let period = Number(req.query.days ?? 7);
    const {from,to}=req.query;
    if(from!==undefined || to!==undefined){
      const valid=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
      if(!valid(from)||!valid(to))fail(422,'Periksa tanggal laporan.');
      period=(Date.parse(to)-Date.parse(from))/86400000+1;
      if(period<1||period>366)fail(422,'Rentang laporan maksimal 366 hari.');
    }else if (![7,30].includes(period)) fail(422,'Pilih periode 7 atau 30 hari.');
    const basis=req.query.basis || 'order';
    if (!['order','paid','cash'].includes(basis)) fail(422,'Dasar tanggal laporan tidak dikenal.');
    const shopId = req.query.shop || null;
    if (user.role === 'partner' && (!user.shopId || (shopId && shopId !== user.shopId))) fail(403,'Akses ditolak.');
    return all(`
      WITH days AS (
        SELECT coalesce($4::date,(now() AT TIME ZONE 'Asia/Jakarta')::date)-i AS day FROM generate_series(0,$1::int-1) AS i
      ), scoped AS (
        SELECT doc FROM orders WHERE doc->'payment'->>'status'='Lunas' AND ($2::text IS NULL OR shop_id=$2)
      ), movements AS (
        SELECT (CASE WHEN $3='order' THEN doc->>'createdAt' ELSE doc->'payment'->>'verifiedAt' END)::timestamptz AS at,
          (doc->'payment'->>'amount')::bigint AS gross, (doc->'payment'->>'amount')::bigint AS net,1 AS n,
          (doc->>'commissionAmount')::bigint AS commission, (doc->>'netAmount')::bigint AS partner,
          (doc->'payout'->>'amount')::bigint AS paid, (doc->>'availableAmount')::bigint AS available,
          (doc->>'outstandingAmount')::bigint AS outstanding, (doc->>'recoveryAmount')::bigint AS recovery
          FROM scoped
        UNION ALL
        SELECT (CASE $3 WHEN 'cash' THEN entry->>'closedAt' WHEN 'order' THEN doc->>'createdAt' ELSE doc->'payment'->>'verifiedAt' END)::timestamptz,
          0,(entry->>'amount')::bigint,0,0,0,0,0,0,0 FROM scoped CROSS JOIN LATERAL jsonb_array_elements(
          coalesce(doc->'adjustmentHistory','[]'::jsonb)||jsonb_build_array(doc->'balance')) entry WHERE entry->>'closedAt' IS NOT NULL
      )
      SELECT to_char(day,'YYYY-MM-DD') AS day,coalesce(sum(n),0)::int AS count,coalesce(sum(gross),0)::float8 AS amount,
        coalesce(sum(net),0)::float8 AS net,
        coalesce(sum(commission),0)::float8 AS commission, coalesce(sum(partner),0)::float8 AS partner,
        coalesce(sum(paid),0)::float8 AS paid, coalesce(sum(available),0)::float8 AS available,
        coalesce(sum(outstanding),0)::float8 AS outstanding, coalesce(sum(recovery),0)::float8 AS recovery,
        coalesce(sum(-net) FILTER (WHERE n=0 AND net<0),0)::float8 AS refunds,
        coalesce(sum(net) FILTER (WHERE n=0 AND net>0),0)::float8 AS extra
        FROM days LEFT JOIN movements ON (at AT TIME ZONE 'Asia/Jakarta')::date=day GROUP BY day ORDER BY day
    `,period,user.role==='partner'?user.shopId:shopId,basis,to??null);
  }
  // Daftar alamat dipakai ulang oleh halaman profil dan formulir jemput.
  if(collection==='addresses' && segments.length===1 && method==='GET'){
    ensureRole(user,'customer');
    return all('SELECT address,area,pin,preferred FROM customer_addresses WHERE customer_id=$1 ORDER BY preferred DESC, area,address',user.id);
  }
  if(collection==='profile' && segments.length===1 && method==='GET'){
    ensureRole(user);
    if(req.query.fields==='contact')return await one('SELECT phone FROM account_profiles WHERE account_id=$1',user.id) || {phone:''};
    return await one('SELECT phone,photo FROM account_profiles WHERE account_id=$1',user.id) || {phone:'',photo:''};
  }
  if(collection==='profile' && segments.length===1 && method==='PATCH'){
    ensureRole(user);
    const row=await one('UPDATE accounts SET name=$2 WHERE id=$1 RETURNING *',user.id,cleanText(body.name,'nama',80));
    if(body.phone!==undefined || body.photo!==undefined){
      const phone=body.phone===undefined?null:body.phone===''?'':mobileNumber(body.phone);
      if(body.photo!==undefined && body.photo!=='')readPhoto(body.photo);
      await query(`INSERT INTO account_profiles(account_id,phone,photo) VALUES($1,coalesce($2,''),coalesce($3,''))
        ON CONFLICT(account_id) DO UPDATE SET phone=coalesce($2,account_profiles.phone),photo=coalesce($3,account_profiles.photo)`,
        user.id,phone,body.photo??null);
    }
    return userView(row);
  }
  if(collection==='addresses' && segments.length===1 && method==='POST'){
    ensureRole(user,'customer');
    const area=cleanText(body.area,'kecamatan',160),address=cleanText(body.address,'alamat',300);
    await query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',user.id);
    const first=!(await one('SELECT 1 FROM customer_addresses WHERE customer_id=$1 LIMIT 1',user.id));
    if(body.preferred===true)await query('UPDATE customer_addresses SET preferred=false WHERE customer_id=$1 AND preferred',user.id);
    const added=await query('INSERT INTO customer_addresses(customer_id,area,address,preferred) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING address',user.id,area,address,first||body.preferred===true);
    if(!added.rowCount)fail(409,'Alamat sudah tersimpan.');
    return {ok:true};
  }
  if(collection==='addresses' && segments.length===1 && ['PATCH','DELETE'].includes(method)){
    ensureRole(user,'customer');
    const area=cleanText(body.area,'area',160), address=cleanText(body.address,'alamat',300);
    await query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',user.id);
    if(method==='DELETE'){
      const removed=await one('DELETE FROM customer_addresses WHERE customer_id=$1 AND area=$2 AND address=$3 RETURNING preferred',user.id,area,address);
      if(removed?.preferred)await query(`UPDATE customer_addresses SET preferred=true WHERE customer_id=$1 AND (area,address)=
        (SELECT area,address FROM customer_addresses WHERE customer_id=$1 ORDER BY area,address LIMIT 1)`,user.id);
    }
    else {
      const prior=await one('SELECT * FROM customer_addresses WHERE customer_id=$1 AND area=$2 AND address=$3',user.id,area,address);
      if(!prior)fail(404,'Alamat tidak ditemukan.');
      if(body.preferred===true)await query('UPDATE customer_addresses SET preferred=false WHERE customer_id=$1 AND preferred',user.id);
      const next=body.newAddress===undefined?address:cleanText(body.newAddress,'alamat baru',300);
      if(next!==address && await one('SELECT 1 FROM customer_addresses WHERE customer_id=$1 AND area=$2 AND address=$3',user.id,area,next))fail(409,'Alamat sudah tersimpan.');
      await query('UPDATE customer_addresses SET address=$4,preferred=$5,pin=$6 WHERE customer_id=$1 AND area=$2 AND address=$3',
        user.id,area,address,next,body.preferred===true||prior.preferred,next===address?prior.pin:null);
    }
    return {ok:true};
  }
  // Mulai penelusuran tombol Kirim Pesanan di sini. Bedakan pembacaan daftar dengan POST pesanan baru.
  if (collection === 'orders') {
    ensureRole(user);
    if (!id && method === 'GET') {
      if(req.query.summary==='1'){
        if (user.role === 'customer') fail(403, 'Ringkasan khusus staf.');
        const rows=await orderList(client,user,req.query,true);
        return user.role==='admin'&&user.scopes&&!user.scopes.includes('finance')?rows.map(({shop_id,total,completed,weighing,confirmation,waiting})=>({shop_id,total,completed,weighing,confirmation,waiting})):rows;
      }
      const page=await orderList(client,user,req.query);
      const orders=page.orders.map(orderView);
      if(req.query.page==='1')return {...page,orders};
      reply.header('Link','</api/orders?page=1>; rel="successor-version"');
      let cursor=page.next;
      while(cursor){
        const next=await orderList(client,user,{...req.query,before:cursor});
        orders.push(...next.orders.map(orderView));cursor=next.next;
      }
      return orders;
    }
    if (!id && method === 'POST') {
      ensureRole(user, 'customer');
      // Percobaan ulang dari draft yang sama membawa requestId yang sama. Cari hasil sebelumnya sebelum membuat pesanan lagi.
      const key = cleanText(body.requestId, 'identitas permintaan', 160);
      await query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', JSON.stringify([user.id,key]));
      const prior = await one('SELECT doc FROM orders WHERE customer_id=$1 AND request_id=$2', user.id, key);
      if (prior) {
        const existing = prior.doc;
        const sameItems = Array.isArray(body.items) && body.items.length === existing.items.length
          && existing.items.every((item, i) => item.serviceId === body.items[i]?.serviceId && item.quantity === body.items[i]?.quantity);
        if ((body.voucher||null)!==(existing.voucher||null)|| (body.method??'dropoff')!==(existing.method??'dropoff') ||
            (existing.delivery && (typeof body.address!=='string' || body.address.trim()!==existing.delivery.address ||
              (body.area && !existing.delivery.area.split(/[,;]/).some(area=>area.trim()===body.area)) ||
              body.pin?.lat!==existing.delivery.pin?.lat || body.pin?.lng!==existing.delivery.pin?.lng ||
              Date.parse(body.pickupAt)!==Date.parse(existing.delivery.requestedAt??existing.delivery.pickupAt))) ||
            (typeof body.reservation?.contact==='string' ? body.reservation.contact.trim() : body.reservation?.contact)!==existing.reservation?.contact ||
            (body.reservation?mobileNumber(body.reservation.phone):undefined)!==existing.reservation?.phone ||
            String(body.reservation?.note || '').slice(0,500)!==(existing.reservation?.note || '') ||
            body.shopId !== existing.shopId || !sameItems) fail(409, 'Identitas permintaan sudah digunakan untuk pesanan lain.');
        return orderView(existing);
      }
      const shop = await getShop(cleanText(body.shopId, 'toko'));
      // Hitung biaya memakai katalog server. Bandingkan hasilnya dengan estimasi yang disetujui pelanggan.
      if(body.voucher&&(!demo||body.voucher!=='JINJA10'))fail(422,'Voucher tidak tersedia.');
      // Harga promo per unit disimpan juga untuk perhitungan timbang ulang.
      const quoted=body.voucher?{...shop,services:shop.services.map(s=>({...s,price:Math.max(1,Math.round(s.price*0.9))}))}:shop;
      const order = makeOrder(user, quoted, body);
      if(body.voucher)order.voucher=body.voucher;
      if(order.delivery)await checkVisit(client,shop,order.delivery.pickupAt);
      await snapshotCommission(client, order);
      if(order.total>20000000)fail(422,'Total melebihi batas GoPay Rp20.000.000.');
      if (body.expectedTotal !== undefined && body.expectedTotal !== order.total)
        fail(409,'Harga berubah. Muat ulang untuk memeriksa total terbaru.');
      order.prepaid = true;
      order.status = order.delivery?'Menunggu jadwal':'Menunggu konfirmasi';
      if(order.delivery)order.delivery.requestedAt=order.delivery.pickupAt;
      await query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES ($1,$2,$3,$4,$5)', order.id, order.shopId, user.id, key, JSON.stringify(order));
      // Catat peristiwa awal di transaksi yang sama dengan pesanan agar riwayat dan data utama konsisten.
      await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',order.id,user.name,'Pesanan dibuat · '+order.status);
      if(order.delivery && (body.saveAddress===true || body.defaultAddress===true)){
        const {address,area,pin}=order.delivery;
        await query('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',user.id);
        if(body.defaultAddress===true) await query('UPDATE customer_addresses SET preferred=false WHERE customer_id=$1 AND preferred',user.id);
        await query('INSERT INTO customer_addresses(customer_id,address,area,pin,preferred) VALUES($1,$2,$3,$4,$5) ON CONFLICT(customer_id,area,address) DO UPDATE SET pin=excluded.pin,preferred=customer_addresses.preferred OR excluded.preferred',user.id,address,area,pin||null,body.defaultAddress===true);
      }
      return orderView(order);
    }
    if (id) {
      const order = await getOrder(id, user);
      if(resource==='evidence' && (segments.length===3||segments.length===4))return evidence(client,user,order,method,resourceId,body,reply);
      if(segments.length===3 && resource==='customer-photo' && method==='GET'){
        ensureRole(user,'partner');
        const profile=await one('SELECT photo FROM account_profiles WHERE account_id=$1',order.customerId);
        if(!profile?.photo)fail(404,'Foto tidak ditemukan.');
        const {mime,bytes}=readPhoto(profile.photo);
        return reply.header('Cache-Control','private, no-store').type(mime).send(bytes);
      }
      // Ulasan dikaitkan dengan pesanan sehingga penilaian dapat ditelusuri ke toko yang melayaninya.
      if(segments.length===3 && resource==='review' && method==='POST'){
        ensureRole(user,'customer');
        if(order.status!=='Selesai')fail(409,'Konfirmasi penerimaan cucian sebelum memberi ulasan.');
        const {rating,comment=''}=body;
        if(!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.trim().length>500)
          fail(422,'Pilih 1–5 bintang dan tulis maksimal 500 karakter.');
        const saved=await one('INSERT INTO order_reviews(order_id,rating,comment,demo) VALUES($1,$2,$3,$4) ON CONFLICT(order_id) DO NOTHING RETURNING rating,comment',id,rating,comment.trim(),demo || user.id.startsWith('local-demo-'));
        if(!saved)fail(409,'Pesanan ini sudah diulas.');
        return saved;
      }
      if(segments.length===3 && resource==='support' && method==='POST'){
        const description=changeSupport(order,user,body);
        await query('UPDATE orders SET doc=$1 WHERE id=$2',updateCommission(order),id);
        await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,description);
        return orderView(order);
      }
      if(segments.length===3 && resource==='history' && method==='GET')
        return all('SELECT at,actor,description FROM order_events WHERE order_id=$1 ORDER BY id DESC',id);
      // Mencabut tautan hanya menutup akses melalui tautan itu. Pesanan tetap tersimpan.
      if(segments.length===3 && resource==='receipt-link' && method==='DELETE'){
        await query('DELETE FROM receipt_links WHERE order_id=$1',id);
        return {ok:true};
      }
      if(segments.length===3 && resource==='simulasi-qris' && method==='POST'){
        ensureRole(user,'customer');
        if(!gateway.sandbox||!order.payment?.sandbox||order.payment.channel!=='gopay'||order.payment.status!=='Menunggu transfer')fail(409,'Tagihan tidak menunggu pembayaran QRIS.');
        const link=await one('INSERT INTO demo_qris_links(order_id,token) VALUES($1,$2) ON CONFLICT(order_id) DO UPDATE SET order_id=excluded.order_id RETURNING token',id,randomBytes(32).toString('hex'));
        return {path:'/api/simulasi-qris/'+link.token,origin:process.env.PUBLIC_ORIGIN||null};
      }
      if(segments.length===3 && resource==='receipt-link' && method==='POST'){
        const link=await one(`INSERT INTO receipt_links(order_id,token) VALUES($1,$2) ON CONFLICT(order_id) DO UPDATE SET
          token=CASE WHEN receipt_links.expires_at<=now() THEN excluded.token ELSE receipt_links.token END,
          expires_at=CASE WHEN receipt_links.expires_at<=now() THEN excluded.expires_at ELSE receipt_links.expires_at END RETURNING token`,id,randomBytes(32).toString('hex'));
        return {path:'/api/nota/'+link.token,origin:process.env.PUBLIC_ORIGIN||null};
      }
      if (segments.length === 2 && method === 'GET') {
        return orderView(order);
      }
      // Setiap tombol aksi mengirim nama tindakan. Periksa keadaan pesanan sebelum memilih perubahan yang berlaku.
      if (segments.length === 3 && resource === 'action' && method === 'POST') {
        const priorStatus=order.status;
        const statusNote=user.role==='partner'&&body.statusNote!==undefined
          ?cleanText(body.statusNote,'catatan untuk pelanggan',300):'';
        const before=[order.status,order.payment?.status,order.weightStatus].join('|');
        if(['propose-visit','approve-visit','decline-visit','withdraw-visit'].includes(body.action)){
          if(!['customer','partner'].includes(user.role))fail(403,'Akses ditolak.');
          const description=await changeVisit(order,user,body,async value=>{
            await checkVisit(client,await getShop(order.shopId),value,order.id);
          });
          await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,description);
        }else if(body.action==='request-reschedule'){
          ensureRole(user,'customer');
          if(!order.delivery||!['Menunggu jadwal','Menunggu pembayaran'].includes(order.status)||
             (order.payment&&order.payment.status!=='Kedaluwarsa'))fail(409,'Jadwal ini tidak bisa diubah langsung. Hubungi toko.');
          const shop=await getShop(order.shopId);
          if(!shop.active||!shop.delivery)fail(409,'Penjemputan tidak tersedia.');
          await checkVisit(client,shop,body.scheduledAt,order.id);
          const next=new Date(body.scheduledAt).toISOString();
          const previous=order.delivery.pickupAt;
          order.delivery.pickupAt=next;
          order.delivery.holdAt=new Date().toISOString();
          if(order.payment){
            (order.expiredAttempts??=[]).push({reference:order.payment.reference,attempt:order.payment.attempt});
            delete order.payment;
          }
          delete order.delivery.pickupCourier;
          delete order.delivery.pickupCourierPhone;
          delete order.delivery.assignedId;
          order.status='Menunggu jadwal';
          await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,'Usulan jadwal jemput · '+previous+' → '+next);
        }else if(body.action==='cancel'){
          ensureRole(user,'customer');
          if((order.payment && order.payment.status!=='Kedaluwarsa') || !['Menunggu jadwal','Menunggu pembayaran','Menunggu konfirmasi'].includes(order.status)) fail(409,'Hubungi toko untuk membatalkan pesanan yang sudah memiliki tagihan.');
          order.status='Dibatalkan';
          order.reason=body.reason?cleanText(body.reason,'alasan pembatalan',240):'Dibatalkan oleh pelanggan sebelum pembayaran.';
        } else if (body.action==='close-unpaid'){
          ensureRole(user,'partner');
          if(order.payment?.provider || order.payment?.status!=='Menunggu transfer'||order.status!=='Menunggu pembayaran')
            fail(409,'Tagihan tidak dapat ditutup.');
          order.reason=cleanText(body.note,'hasil pemeriksaan mutasi',240);
          order.payment.status='Kedaluwarsa';order.status='Dibatalkan';
          await recordActivity(order.shopId,'Tagihan lama ditutup setelah pemeriksaan mutasi',order.id);
        } else if (body.action==='invoice' && body.bank==='Bayar di tempat') {
          ensureRole(user,'customer');
          if(order.payment?.bank!=='Bayar di tempat'){
            if(order.status!=='Menunggu pembayaran' || (order.payment && order.payment.status!=='Kedaluwarsa'))
              fail(409,'Pesanan tidak menunggu pilihan pembayaran.');
            if(order.delivery)await checkVisit(client,await getShop(order.shopId),order.delivery.pickupAt,order.id);
            order.payment={bank:body.bank,holder:order.shopName,number:'',amount:order.total,status:'Menunggu pembayaran tunai'};
            order.prepaid=false;
            order.status=order.delivery?'Siap dijemput':'Diterima';
          }
        } else if (body.action === 'invoice') {
          ensureRole(user,'customer');
          if (!(order.prepaid && order.status==='Menunggu pembayaran') && !['Diproses','Siap diambil','Sudah diserahkan','Selesai'].includes(order.status)) fail(409,'Tagihan tersedia setelah total akhir ditetapkan.');
          if(body.bank==='BCA'&&order.total<10000)fail(422,'Minimum virtual account BCA Rp10.000.');
          if(!sandboxMethods(order.total).includes(body.bank)||!gateway.enabled||!gateway.sandbox)fail(409,'Pilih metode pembayaran yang tersedia.');
          if(order.payment&&order.payment.status!=='Kedaluwarsa'&&order.payment.bank!==body.bank)fail(409,'Pesanan sudah memiliki tagihan aktif.');
          if(!order.payment || order.payment.status==='Kedaluwarsa'){
            if(order.total<1 || order.total>20000000)fail(422,'Nominal di luar batas GoPay.');
            if(order.delivery&&order.status==='Menunggu pembayaran')await checkVisit(client,await getShop(order.shopId),order.delivery.pickupAt,order.id);
            const attempt=(order.payment?.attempt||order.expiredAttempts?.at(-1)?.attempt||0)+1;
            await query('DELETE FROM demo_qris_links WHERE order_id=$1',order.id);
            order.payment={provider:'midtrans',channel:['QRIS','GoPay'].includes(body.bank)?'gopay':body.bank==='Mandiri'?'echannel':'bank_transfer',sandbox:true,issuedAt:new Date().toISOString(),attempt,reference:order.id+'_Q'+attempt,
              amount:order.total,bank:body.bank,holder:'Midtrans Sandbox',number:'',status:'Menunggu transfer'};
          }
        // Sinkronkan status dari penyedia saat proses pembayaran belum selesai di halaman nota.
        } else if (body.action === 'sync-qris') {
          ensureRole(user,'customer');
          if (order.payment?.provider!=='midtrans') fail(409,'Pesanan tidak menggunakan QRIS otomatis.');
          await gateway.sync(order,order.payment.channel!=='gopay');
        } else if (body.action==='review-transfer') {
          ensureRole(user,'partner');
          if (order.payment?.provider || order.payment?.status!=='Menunggu verifikasi') fail(409,'Transfer tidak menunggu pemeriksaan.');
          order.payment.reviewNote=cleanText(body.note,'alasan pemeriksaan',240);
          if(demoQr(order))await query('DELETE FROM demo_qris_links WHERE order_id=$1',order.id);
          order.payment.status='Menunggu transfer';
          if(order.prepaid) order.status='Menunggu pembayaran';
          await recordActivity(order.shopId,'Transfer perlu diperiksa ulang',order.id);
        // Pencatatan dana masuk dari penyedia dipisahkan dari pencairan ke mitra.
        } else if (body.action==='refund-progress') {
          ensureRole(user,'admin');
          const b=order.balance;
          if(!b||b.closedAt||b.amount>=0||body.amount!==b.amount||!['Diproses','Gagal'].includes(body.phase))
            fail(409,'Pengembalian dana tidak aktif.');
          if(b.progress?.at(-1)?.phase===body.phase)fail(409,'Tahap ini sudah dicatat.');
          const note=cleanText(body.note,'catatan refund',200);
          (b.progress??=[]).push({phase:body.phase,note,at:new Date().toISOString()});
          await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,'Refund simulasi · '+body.phase+' · '+note);
        } else if (body.action==='record-settlement') {
          const balance=order.balance;
          if(!balance || balance.closedAt || balance.amount!==body.amount) fail(409,'Periksa kembali selisih pembayaran.');
          ensureRole(user,order.payment.provider==='midtrans' && balance.amount<0?'admin':'partner');
          if(balance.progress?.at(-1)?.phase==='Gagal')fail(409,'Mulai proses ulang pengembalian terlebih dahulu.');
          balance.reference=cleanText(body.note,'bukti penyelesaian',120);
          balance.closedAt=new Date().toISOString();
          balance.closedBy=user.id;
          settleSupportRefund(order);
          await recordActivity(order.shopId,'Penyelesaian selisih dicatat · '+balance.reference,order.id);
        } else if (body.action==='record-payout') {
          ensureRole(user,'admin');
          if(order.payment?.provider!=='midtrans' || order.payment.status!=='Lunas' || order.support?.open ||
             order.status!=='Selesai' || (order.balance && !order.balance.closedAt))
            fail(409,'Pesanan belum siap untuk pencatatan pencairan.');
          const {grossAmount:gross, availableAmount:remaining} = updateCommission(order);
          const previous=order.payout;
          if(remaining<=0)fail(409,'Saldo mitra sudah dicairkan.');
          const amount=body.amount;
          if(!Number.isSafeInteger(amount) || amount<=0 || amount!==remaining) fail(422,'Nominal pencairan harus sama dengan sisa saldo mitra.');
          // Kunci toko sampai pencatatan selesai agar rekening yang dikonfirmasi tetap sesuai.
          const store = await getShop(order.shopId);
          const account = store.accounts?.at(-1);
          if (!account) fail(409,'Mitra perlu mengatur rekening pencairan di Toko saya.');
          if (account.bank !== body.destination?.bank || account.number !== body.destination?.number ||
              account.holder !== body.destination?.holder) {
            fail(409,'Rekening pencairan berubah. Muat ulang dan periksa tujuan pencairan.');
          }
          const destination = {bank:account.bank, lastFour:account.number.slice(-4)};
          order.payout={destination,gross,amount:(previous?.amount||0)+remaining,reference:order.payment.sandbox?'SIM-'+order.payment.reference:cleanText(body.note,'referensi transfer',120),at:new Date().toISOString(),by:user.id,...(previous?{previous,finalTransfer:amount}:{})};
          await recordActivity(order.shopId,'Pencairan ke mitra dicatat · '+order.payout.reference,order.id);
        } else if (body.action === 'transferred') {
          ensureRole(user,'customer');
          if(order.payment?.provider==='midtrans' || order.payment?.status!=='Menunggu transfer') fail(409,'Tagihan tidak menunggu transfer.');
          reportTransfer(order);
        } else if (body.action === 'verify-transfer') {
          ensureRole(user,'partner');
          if(order.payment?.provider || order.payment?.status!=='Menunggu verifikasi') fail(409,'Belum ada konfirmasi transfer pelanggan.');
          const reference=cleanText(body.reference,'referensi mutasi',120).toUpperCase();
          const scope=JSON.stringify([order.payment.bank,order.payment.number||order.shopId]);
          const saved=await query('INSERT INTO reconciliation_refs(account_scope,reference,order_id,amount) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',scope,reference,order.id,order.payment.amount);
          if(!saved.rowCount)fail(409,'Referensi mutasi sudah tercatat.');
          order.payment.bankReference=reference;
          order.payment.status='Lunas';
          await recordActivity(order.shopId,'Pembayaran '+order.payment.bank+' diverifikasi · Rp'+order.payment.amount.toLocaleString('id-ID'),order.id);
          order.payment.verifiedBy=user.id;
          order.payment.verifiedAt=new Date().toISOString();
          if(order.prepaid) order.status=order.delivery?'Siap dijemput':'Diterima';
        } else {
          const scheduling=order.delivery && order.status==='Menunggu jadwal' && ['confirm-pickup','reject'].includes(body.action);
          const rescheduling=order.delivery && order.status==='Menunggu pembayaran' && body.action==='reschedule-pickup';
          const dropoffDecision=!order.delivery&&!order.payment&&order.status==='Menunggu konfirmasi'&&['accept','reject'].includes(body.action);
          if(!dropoffDecision && !scheduling && !rescheduling && order.prepaid && order.payment?.status!=='Lunas') fail(409,'Verifikasi pembayaran terlebih dahulu.');
          // Jadwal penjemputan maupun pengantaran harus sesuai aturan operasional toko.
          if(['confirm-pickup','schedule-return','reschedule-pickup'].includes(body.action)){
            ensureRole(user,'partner');
            await checkVisit(client,await getShop(order.shopId),body.scheduledAt,order.id);
          }
          // Aturan perpindahan status pesanan ada di changeOrder dalam domain.mjs.
          if(body.action==='stage'){
            ensureRole(user,'partner');
            const choices=await resources(client,user.shopId,'GET');
            for(const [field,kind,status] of [['machine','machine','Tersedia'],['employee','team','Bertugas'],['rack','rack','Kosong']]){
              if(!body[field])continue;
              const entry=choices.find(row=>row.kind===kind && row.name===body[field]);
              const assigned=entry?.assignment===order.id && ['Dipakai','Terisi'].includes(entry.status);
              if(!entry || (entry.status!==status && !assigned))fail(409,'Sumber daya tidak tersedia. Perbarui pilihan.');
            }
          }
          changeOrder(order, user, body);
          if(order.delivery&&['reschedule-pickup','schedule-return','delivery-failed','pickup-received','handover'].includes(body.action)){
            delete order.delivery.assignedId;
            delete order.delivery.arrivedAt;
            delete order.delivery.position;
          }
          if (order.payment?.status==='Lunas' && ['approve','reject'].includes(body.action)) {
            // Bandingkan total akhir dengan nominal yang sudah dibayar untuk menentukan selisih.
            const amount=(body.action==='reject'?0:order.total)-order.payment.amount;
            if(amount) order.balance={amount,openedAt:new Date().toISOString()};
            else delete order.balance;
          }
        }
        if(body.action==='revise-target'){
          const target=new Date(order.dueAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'});
          await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,'Produksi · Target baru '+target+' WIB · '+order.targetHistory.at(-1).reason);
        }
        if(body.action==='stage') await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,'Produksi · '+body.step);
        if(priorStatus!==order.status){
          delete order.statusNote;
          if(statusNote)order.statusNote={status:order.status,text:statusNote};
        }
        const after=[order.status,order.payment?.status,order.weightStatus].join('|');
        if(['intake','delivery-failed','reschedule-pickup'].includes(body.action))await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,body.action==='intake'?'Kantong diterima · '+order.intake.label:body.action==='delivery-failed'?'Kunjungan gagal · '+order.delivery.lastIncident:'Jadwal jemput diperbarui');
        // Perubahan status atau aksi yang perlu diaudit menambah baris riwayat untuk pesanan ini.
        if(before!==after || ['record-settlement','record-payout','weigh'].includes(body.action))
          await query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',id,user.name,[order.status,order.payment?.status,body.action==='weigh'?'Hasil timbang disimpan':null,body.action==='record-payout'?'Pencairan dicatat':null,body.action==='record-settlement'?'Selisih diselesaikan':null,priorStatus!==order.status&&statusNote?'Catatan toko: '+statusNote:null].filter(Boolean).join(' · '));
        await query('UPDATE orders SET doc=$1 WHERE id=$2', updateCommission(order), id);
        return orderView(order);
      }
    }
  }
  fail(404, 'Halaman tidak ditemukan.');
}



function configuredGateway(demo) {
  if (process.env.NODE_ENV==='production' && process.env.MIDTRANS_SERVER_KEY && !process.env.MIDTRANS_MODE)
    throw new Error('Tetapkan MIDTRANS_MODE secara eksplisit untuk merchant yang digunakan.');
  const mode = process.env.MIDTRANS_MODE || 'sandbox';
  if (!['sandbox','production'].includes(mode)) throw new Error('MIDTRANS_MODE harus sandbox atau production.');
  if (mode === 'production') throw new Error('Gunakan MIDTRANS_MODE=sandbox.');
  return midtrans(process.env.MIDTRANS_SERVER_KEY, mode === 'production');
}

// Fastify menerima HTTP dan memakai pool PostgreSQL yang dibuat di index.ts.
export function createApi({pool, demo = false, logger = false, gateway = configuredGateway(demo),maintenance=false}) {
  const trusted=process.env.TRUSTED_PROXY_CIDRS?.split(',').map(value=>value.trim()).filter(Boolean);
  const app = Fastify({logger:logger===true?{serializers:{req:req=>({method:req.method,route:req.routeOptions?.url})}}:logger,
    trustProxy:trusted?.length?trusted:false, bodyLimit:3 * 1024 * 1024});
  app.addHook('onSend',async (_req,reply) => {
    reply.header('X-Content-Type-Options','nosniff').header('X-Frame-Options','DENY')
      .header('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
    if (process.env.NODE_ENV==='production') reply.header('Strict-Transport-Security','max-age=31536000');
  });
  let work,timer;
  if(maintenance)app.addHook('onReady',async()=>{
    timer=setInterval(()=>{
      if(!work)work=maintainOrders(pool,gateway,app.log).then(()=>deliverPush(pool)).catch(error=>app.log.error(error)).finally(()=>{work=null});
    },60000);
    timer.unref();
  });
  app.addHook('onClose', async () => {clearInterval(timer);await work;await pool.end()});
  app.setErrorHandler((err, req, reply) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) req.log.error(err);
    reply.code(status).send({error:status >= 500 ? 'Terjadi kesalahan pada server.' : err.message});
  });
  // Endpoint kesehatan dipakai untuk memeriksa kesiapan layanan.
  app.get('/health', async () => {
    await pool.query('SELECT 1');
    return {ok:true};
  });
  app.route({
    method:['GET','POST','PUT','PATCH','DELETE'], url:'/api/*',
    async handler(req, reply) {
      reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff');
      const origin=req.headers.origin;
      const expectedOrigin=process.env.PUBLIC_ORIGIN || (process.env.NODE_ENV==='production'?'https':req.protocol)+'://'+req.headers.host;
      if (req.method !== 'GET' && ((origin && origin!==expectedOrigin) ||
          (req.headers['sec-fetch-site']==='cross-site' && origin!==expectedOrigin))) fail(403,'Asal permintaan tidak sesuai.');
      const segments = req.params['*'].split('/').filter(Boolean);
      const simulatorForm=segments.length===2 && segments[0]==='simulasi-qris' && req.headers['content-type']?.startsWith('text/plain');
      const body = simulatorForm?{}:req.body ?? {};
      if (typeof body !== 'object' || Array.isArray(body)) fail(400,'Data JSON tidak valid.');
      const authRequest=req.method==='POST' && segments.length===1 && ['login','register','register-partner','change-password','reset-password','request-email','verify-email','request-recovery'].includes(segments[0]);
      const changesDestination=req.method==='PATCH' && segments[0]==='shops' && segments.length===2 &&
        body.account!==undefined;
      if (changesDestination) await limitAuth(pool,'payment-settings',req.ip,null,reply);
      const signup=req.method==='POST' && segments.length===1 && ['signup-code','register','register-partner'].includes(segments[0]);
      const reservation=(authRequest||signup) && await limitAuth(pool,segments[0],req.ip,signup?body.email:body.username,reply);
      const handle = async client => {
        const result=await route(client,req,reply,segments,body,demo,gateway);
        if (reservation) await client.query('UPDATE auth_limits SET attempts=GREATEST(0,attempts-1) WHERE bucket=$1 AND expires_at=$2',[reservation.key,reservation.expiry]);
        return result;
      };
      // GET biasa cukup membaca lewat pool. Simulasi QR dapat mengubah data sehingga ikut transaksi.
      return req.method === 'GET' && segments[0]!=='simulasi-qris' ? handle(pool) : transaction(pool,handle);
    }
  });
  return app;
}
