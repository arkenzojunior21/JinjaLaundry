import {midtrans} from './midtrans.mjs';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import Fastify from 'fastify';
import { transaction } from './postgres.mjs';
import { changeOrder, checkedService, cleanText, fail, makeOrder, readPhoto } from './domain.mjs';

const sessionName = 'jinja_session';
const lifetime = 7 * 24 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest('hex');

function userView(row) {
  return row && { id: row.id, name: row.name, role: row.role, shopId: row.shop_id, username: row.username };
}

// Restore the individual demo covers for shops seeded with the shared placeholder.
function currentShop(doc) {
  if (doc.photo === '/images/courtyard.webp' && /^[1-8]$/.test(doc.id)) {
    return {...doc, photo:`/images/shop-${doc.id}.webp`};
  }
  if (doc.photo === '/images/jinja-mark.svg') return {...doc, photo:'/images/courtyard.webp'};
  return doc;
}

function ensureRole(user, role) {
  if (!user) fail(401, 'Silakan masuk terlebih dahulu.');
  if (role && user.role !== role) fail(403, 'Akses ditolak.');
}

async function route(client, req, reply, segments, body, demo, gateway) {
  const method = req.method;
  const readLock = method === 'GET' ? '' : ' FOR UPDATE';
  const query = (sql, ...args) => client.query(sql, args);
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
  async function getOrder(id, user) {
    ensureRole(user);
    const row = await one('SELECT * FROM orders WHERE id=$1' + readLock, id);
    if (!row || (user.role === 'customer' && row.customer_id !== user.id)
        || (user.role === 'partner' && row.shop_id !== user.shopId)) fail(404, 'Pesanan tidak ditemukan.');
    return row.doc;
  }

  const [collection, id, resource, resourceId] = segments;
  const token = req.headers.cookie?.split(/;\s*/).find(p => p.startsWith(sessionName + '='))?.slice(sessionName.length + 1);
  const user = token ? userView((await one(`
    SELECT a.* FROM accounts a JOIN sessions s ON a.id=s.account_id
    WHERE s.digest=$1 AND s.expires>$2`, digest(token), Date.now()))) : null;
  const updateCookie = (value, seconds) => reply.header('Set-Cookie',
    sessionName + '=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + seconds + (process.env.NODE_ENV === 'production' ? '; Secure' : ''));

  const recordActivity = (shopId, description, orderId = null) => query(
    'INSERT INTO activity_log(actor_id,shop_id,description,order_id) VALUES ($1,$2,$3,$4)',
    user.id,shopId,description,orderId
  );
  if (collection==='midtrans' && id==='notification' && segments.length===2 && method==='POST') {
    if (!gateway.signed(body)) fail(403,'Notifikasi pembayaran tidak sah.');
    const match=/^(JL-[A-Z0-9-]+)_Q[0-9]+$/.exec(body.order_id);
    if (!match) fail(404,'Referensi QRIS tidak dikenal.');
    const row=await one('SELECT doc FROM orders WHERE id=$1 FOR UPDATE',match[1]);
    if (row?.doc.payment?.provider!=='midtrans') fail(404,'Pesanan QRIS tidak ditemukan.');
    const order=row.doc;
    if (order.payment.reference===body.order_id) {
      await gateway.sync(order,false);
      await query('UPDATE orders SET doc=$1 WHERE id=$2',order,order.id);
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

  if (collection === 'articles' && !resource) {
    if (method === 'GET' && (!id || id === 'manage')) {
      if (id) ensureRole(user, 'admin');
      return await all('SELECT * FROM articles ' + (id ? '' : 'WHERE published=1 ') + 'ORDER BY id DESC');
    }
    ensureRole(user, 'admin');
    if (id && !(await one('SELECT id FROM articles WHERE id=$1', id))) fail(404, 'Artikel tidak ditemukan.');
    if (method === 'DELETE' && id) {
      await query('DELETE FROM articles WHERE id=$1', id);
      return {ok:true};
    }
    if ((!id && method === 'POST') || (id && method === 'PUT')) {
      const title = cleanText(body.title,'judul',150);
      const content = cleanText(body.body,'isi artikel',12000);
      if (typeof body.published !== 'boolean') fail(422,'Pilih status artikel.');
      const fields = [title,content,Number(body.published)];
      if (id) await query('UPDATE articles SET title=$1,body=$2,published=$3 WHERE id=$4', ...fields,id);
      else await query('INSERT INTO articles(title,body,published) VALUES ($1,$2,$3)', ...fields);
      return {ok:true};
    }
  }
  if (segments.length === 1 && collection === 'me' && method === 'GET') return { user: user || null, demo };
  if (segments.length === 1 && collection === 'accounts' && method === 'GET') {
    if (!demo) {
      ensureRole(user, 'admin');
      return (await all('SELECT id,name,role,shop_id,username FROM accounts ORDER BY username')).map(userView);
    }
    return (await all('SELECT id,name,role,shop_id,username FROM accounts WHERE id=username ORDER BY username')).map(userView);
  }
  if (segments.length === 1 && ['register','register-partner','login'].includes(collection) && method === 'POST') {
    const username = cleanText(body.username, 'nama pengguna', 80).toLowerCase();
    const password = body.password;
    if (typeof password !== 'string' || !password.length || password.length > 200) fail(422,'Kata sandi tidak valid.');
    if (collection !== 'login') {
      const name = cleanText(body.name,'nama lengkap',80);
      if (!/^[a-z0-9_]{3,40}$/.test(username) || password.length < 8) fail(422,'Periksa nama pengguna dan panjang kata sandi.');
      let shopId = null;
      if (collection === 'register-partner') {
        const lat = body.lat, lng = body.lng;
        if (!Number.isFinite(lat) || Math.abs(lat)>90 || !Number.isFinite(lng) || Math.abs(lng)>180) fail(422,'Periksa koordinat toko.');
        shopId = randomUUID();
        const shop = {id:shopId,name:cleanText(body.store,'nama toko'),area:cleanText(body.area,'area'),
          address:cleanText(body.address,'alamat',160),hours:cleanText(body.hours,'jam buka'),lat,lng,
          photo:'/images/courtyard.webp',active:true,services:[]};
        await query('INSERT INTO shops(id,doc) VALUES ($1,$2)', shopId,JSON.stringify(shop));
      }
      const salt = randomBytes(16).toString('hex');
      const saved = await query('INSERT INTO accounts VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(username) DO NOTHING', randomUUID(),username,name,shopId?'partner':'customer',shopId,salt,scryptSync(password,salt,32).toString('hex'));
      if (!saved.rowCount) fail(409,'Nama pengguna sudah digunakan.');
    }
    const row = await one('SELECT * FROM accounts WHERE username=$1', username);
    if (!row || !timingSafeEqual(scryptSync(password, row.salt, 32), Buffer.from(row.hash, 'hex'))) {
      fail(401, 'Nama pengguna atau kata sandi keliru.');
    }
    const newToken = randomBytes(32).toString('hex');
    if (token) await query('DELETE FROM sessions WHERE digest=$1', digest(token));
    await query('DELETE FROM sessions WHERE expires<=$1', Date.now());
    await query('INSERT INTO sessions VALUES ($1,$2,$3)', digest(newToken), row.id, Date.now() + lifetime * 1000);
    updateCookie(newToken, lifetime);
    return { user: userView(row) };
  }
  if (segments.length === 1 && collection === 'logout' && method === 'POST') {
    if (token) await query('DELETE FROM sessions WHERE digest=$1', digest(token));
    updateCookie('', 0);
    return { user: null };
  }
  if (collection === 'shops') {
    if (!id && method === 'GET') {
      return (await all('SELECT doc FROM shops ORDER BY sequence')).map(row => ({...currentShop(row.doc),automaticQris:gateway.enabled}))
        .filter(shop => shop.active || user?.role === 'admin' || user?.shopId === shop.id);
    }
    if (id) {
      const shop = await getShop(id);
      if (method === 'GET' && !shop.active && user?.shopId !== id && user?.role !== 'admin') fail(404, 'Toko tidak ditemukan.');
      if (segments.length === 2 && method === 'GET') return {...shop,automaticQris:gateway.enabled};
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
        return saveShop({ ...shop, active: body.active });
      }
      const adminCatalog = user?.role === 'admin' && resource === 'services' && ['POST','PUT'].includes(method);
      if (!adminCatalog) {
        ensureRole(user, 'partner');
        if (user.shopId !== id) fail(403, 'Anda hanya dapat mengelola toko sendiri.');
      }
      if (segments.length === 2 && method === 'PATCH') {
        for (const key of ['name','area','address','hours']) {
          if (body[key] !== undefined) shop[key] = cleanText(body[key], key, 160);
        }
        if (body.qris !== undefined) {
          const address=cleanText(body.qris,'URL gambar QRIS',1500);
          if (!URL.canParse(address) || new URL(address).protocol !== 'https:') fail(422,'Gunakan URL HTTPS gambar QRIS toko.');
          if (shop.qris !== address) await recordActivity(id,shop.qris?'QRIS diganti':'QRIS ditambahkan');
          shop.qris=address;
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
      if (resource === 'services' && segments.length === 3 && method === 'POST') {
        shop.services.push(checkedService(body, randomUUID()));
        if (adminCatalog) await recordActivity(id, 'Layanan ditambahkan oleh super admin');
        return saveShop(shop);
      }
      if (resource === 'services' && segments.length === 4 && method === 'PUT') {
        const i = shop.services.findIndex(s => s.id === resourceId);
        if (i < 0) fail(404, 'Layanan tidak ditemukan.');
        shop.services[i] = checkedService(body, resourceId);
        if (adminCatalog) await recordActivity(id, 'Layanan diperbarui oleh super admin');
        return saveShop(shop);
      }
    }
  }
  if (collection === 'reports' && id === 'sales' && segments.length === 2 && method === 'GET') {
    ensureRole(user);
    if (!['partner','admin'].includes(user.role)) fail(403,'Akses ditolak.');
    const period = Number(req.query.days ?? 7);
    if (![7,30].includes(period)) fail(422,'Pilih periode 7 atau 30 hari.');
    const basis=req.query.basis || 'order';
    if (!['order','paid'].includes(basis)) fail(422,'Dasar tanggal laporan tidak dikenal.');
    const shopId = req.query.shop || null;
    if (user.role === 'partner' && shopId && shopId !== user.shopId) fail(403,'Akses ditolak.');
    return all(`
      WITH days AS (
        SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date - i AS day
        FROM generate_series(0,$1::int-1) AS i
      ), paid AS (
        SELECT ((CASE WHEN $3='paid' THEN doc->'payment'->>'verifiedAt' ELSE doc->>'createdAt' END)::timestamptz AT TIME ZONE 'Asia/Jakarta')::date AS day,
               (doc->'payment'->>'amount')::bigint AS amount
        FROM orders
        WHERE doc->'payment'->>'status'='Lunas' AND ($2::text IS NULL OR shop_id=$2)
      )
      SELECT to_char(days.day,'YYYY-MM-DD') AS day, count(paid.amount)::int AS count,
             coalesce(sum(paid.amount),0)::float8 AS amount
      FROM days LEFT JOIN paid USING(day) GROUP BY days.day ORDER BY days.day
    `, period, user.role === 'partner' ? user.shopId : shopId, basis);
  }
  if (collection === 'orders') {
    ensureRole(user);
    if (!id && method === 'GET') {
      const clauses = { admin: ['',[]], partner: [' WHERE shop_id=$1',[user.shopId]], customer: [' WHERE customer_id=$1',[user.id]] };
      const [where, args] = clauses[user.role];
      return (await all('SELECT doc FROM orders' + where + ' ORDER BY sequence DESC', ...args))
        .map(row => row.doc);
    }
    if (!id && method === 'POST') {
      ensureRole(user, 'customer');
      const key = cleanText(body.requestId, 'identitas permintaan', 160);
      await query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', JSON.stringify([user.id,key]));
      const prior = await one('SELECT doc FROM orders WHERE customer_id=$1 AND request_id=$2', user.id, key);
      if (prior) {
        const existing = prior.doc;
        const sameItems = Array.isArray(body.items) && body.items.length === existing.items.length
          && existing.items.every((item, i) => item.serviceId === body.items[i]?.serviceId && item.quantity === body.items[i]?.quantity);
        if (body.shopId !== existing.shopId || !sameItems) fail(409, 'Identitas permintaan sudah digunakan untuk pesanan lain.');
        return existing;
      }
      const shop = await getShop(cleanText(body.shopId, 'toko'));
      const order = makeOrder(user, shop, body);
      if (!shop.accounts?.length && !shop.qris && !gateway.enabled && !(demo && /^[1-8]$/.test(shop.id)))
        fail(409,'Toko belum menyiapkan pembayaran. Silakan pilih toko lain.');
      if (body.expectedTotal !== undefined && body.expectedTotal !== order.total)
        fail(409,'Harga berubah. Muat ulang untuk memeriksa total terbaru.');
      order.prepaid = true;
      order.status = 'Menunggu pembayaran';
      await query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES ($1,$2,$3,$4,$5)', order.id, order.shopId, user.id, key, JSON.stringify(order));
      return order;
    }
    if (id) {
      const order = await getOrder(id, user);
      if (segments.length === 2 && method === 'GET') return order;
      if (segments.length === 3 && resource === 'action' && method === 'POST') {
        if (body.action === 'invoice') {
          ensureRole(user,'customer');
          if (!(order.prepaid && order.status==='Menunggu pembayaran') && !['Diproses','Siap diambil','Sudah diserahkan','Selesai'].includes(order.status)) fail(409,'Tagihan tersedia setelah total akhir ditetapkan.');
          const shop=await getShop(order.shopId);
          if (gateway.enabled && order.prepaid && body.bank==='QRIS' && (!order.payment || order.payment.status==='Kedaluwarsa')) {
            const attempt=(order.payment?.attempt||0)+1;
            order.payment={provider:'midtrans',sandbox:gateway.sandbox,attempt,reference:order.id+'_Q'+attempt,amount:order.total,bank:'QRIS',
              holder:'JINJA Laundry',number:'',status:'Menunggu transfer'};
          }
          const methods=[...(shop.accounts||[])];
          if(shop.qris) methods.push({bank:'QRIS',holder:shop.name,number:'',qr:shop.qris});
          if (demo && !methods.length && /^[1-8]$/.test(shop.id))
            methods.push(...['BNI','BCA','Mandiri','QRIS'].map(bank=>({bank,holder:shop.name,number:'',demo:true})));
          const account=methods.find(a=>a.bank===body.bank);
          if (!order.payment && !account) fail(409,'Rekening bank ini belum disiapkan mitra.');
          order.payment ??= {...account,amount:order.total,status:'Menunggu transfer'};
        } else if (body.action === 'sync-qris') {
          ensureRole(user,'customer');
          if (order.payment?.provider!=='midtrans') fail(409,'Pesanan tidak menggunakan QRIS otomatis.');
          await gateway.sync(order,true);
        } else if (body.action==='review-transfer') {
          ensureRole(user,'partner');
          if (order.payment?.provider || order.payment?.status!=='Menunggu verifikasi') fail(409,'Transfer tidak menunggu pemeriksaan.');
          order.payment.reviewNote=cleanText(body.note,'alasan pemeriksaan',240);
          order.payment.status='Menunggu transfer';
          if(order.prepaid) order.status='Menunggu pembayaran';
          await recordActivity(order.shopId,'Transfer perlu diperiksa ulang',order.id);
        } else if (body.action==='record-settlement') {
          const balance=order.balance;
          if(!balance || balance.closedAt || balance.amount!==body.amount) fail(409,'Periksa kembali selisih pembayaran.');
          ensureRole(user,order.payment.provider==='midtrans' && balance.amount<0?'admin':'partner');
          balance.reference=cleanText(body.note,'bukti penyelesaian',120);
          balance.closedAt=new Date().toISOString();
          balance.closedBy=user.id;
          await recordActivity(order.shopId,'Penyelesaian selisih dicatat · '+balance.reference,order.id);
        } else if (body.action==='record-payout') {
          ensureRole(user,'admin');
          if(order.payment?.provider!=='midtrans' || order.payment.status!=='Lunas' || order.payout ||
             !['Selesai','Sudah diserahkan'].includes(order.status) || (order.balance && !order.balance.closedAt))
            fail(409,'Pesanan belum siap untuk pencatatan pencairan.');
          const gross=order.payment.amount+Math.min(0,order.balance?.amount||0);
          const amount=body.amount;
          if(!Number.isSafeInteger(amount) || amount<=0 || amount>gross) fail(422,'Periksa nominal transfer ke mitra.');
          order.payout={gross,amount,reference:cleanText(body.note,'referensi transfer',120),at:new Date().toISOString(),by:user.id};
          await recordActivity(order.shopId,'Pencairan ke mitra dicatat · '+order.payout.reference,order.id);
        } else if (body.action === 'transferred') {
          ensureRole(user,'customer');
          if(order.payment?.provider==='midtrans' || order.payment?.status!=='Menunggu transfer') fail(409,'Tagihan tidak menunggu transfer.');
          order.payment.status='Menunggu verifikasi';
          delete order.payment.reviewNote;
          order.payment.reportedAt=new Date().toISOString();
          if(order.prepaid) order.status='Menunggu konfirmasi';
        } else if (body.action === 'verify-transfer') {
          ensureRole(user,'partner');
          if(order.payment?.status!=='Menunggu verifikasi') fail(409,'Belum ada konfirmasi transfer pelanggan.');
          order.payment.status='Lunas';
          await recordActivity(order.shopId,'Pembayaran '+order.payment.bank+' diverifikasi · Rp'+order.payment.amount.toLocaleString('id-ID'),order.id);
          order.payment.verifiedBy=user.id;
          order.payment.verifiedAt=new Date().toISOString();
          if(order.prepaid) order.status='Diterima';
        } else {
          if(order.prepaid && order.payment?.status!=='Lunas') fail(409,'Verifikasi pembayaran terlebih dahulu.');
          changeOrder(order, user, body);
          if (order.payment?.status==='Lunas' && ['approve','reject'].includes(body.action)) {
            const amount=(body.action==='reject'?0:order.total)-order.payment.amount;
            if(amount) order.balance={amount,openedAt:new Date().toISOString()};
            else delete order.balance;
          }
        }
        await query('UPDATE orders SET doc=$1 WHERE id=$2', JSON.stringify(order), id);
        return order;
      }
    }
  }
  fail(404, 'Halaman tidak ditemukan.');
}



function configuredGateway(demo) {
  const mode = process.env.MIDTRANS_MODE || 'sandbox';
  if (!['sandbox','production'].includes(mode)) throw new Error('MIDTRANS_MODE harus sandbox atau production.');
  if (mode === 'production' && demo) throw new Error('QRIS produksi memerlukan mode demo nonaktif.');
  return midtrans(process.env.MIDTRANS_SERVER_KEY, mode === 'production');
}

export function createApi({pool, demo = false, logger = false, gateway = configuredGateway(demo)}) {
  const app = Fastify({logger, bodyLimit:3 * 1024 * 1024});
  app.addHook('onClose', async () => pool.end());
  app.setErrorHandler((err, req, reply) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) req.log.error(err);
    reply.code(status).send({error:status >= 500 ? 'Terjadi kesalahan pada server.' : err.message});
  });
  app.get('/health', async () => {
    await pool.query('SELECT 1');
    return {ok:true};
  });
  app.route({
    method:['GET','POST','PUT','PATCH','DELETE'], url:'/api/*',
    async handler(req, reply) {
      reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff');
      if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== process.env.PUBLIC_ORIGIN
          && new URL(req.headers.origin).host !== req.headers.host) fail(403,'Asal permintaan tidak sesuai.');
      const segments = req.params['*'].split('/').filter(Boolean);
      const body = req.body ?? {};
      if (typeof body !== 'object' || Array.isArray(body)) fail(400,'Data JSON tidak valid.');
      const handle = client => route(client,req,reply,segments,body,demo,gateway);
      return req.method === 'GET' ? handle(pool) : transaction(pool,handle);
    }
  });
  return app;
}
