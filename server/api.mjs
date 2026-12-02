import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { openDatabase, transaction } from './database.mjs';
import { changeOrder, checkedService, cleanText, fail, makeOrder, readPhoto } from './domain.mjs';

const sessionName = 'jinja_session';
const lifetime = 7 * 24 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest('hex');

function userView(row) {
  return row && { id: row.id, name: row.name, role: row.role, shopId: row.shop_id, username: row.username };
}

function ensureRole(user, role) {
  if (!user) fail(401, 'Silakan masuk terlebih dahulu.');
  if (role && user.role !== role) fail(403, 'Akses ditolak.');
}

async function readBody(req) {
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) fail(403, 'Asal permintaan tidak sesuai.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 3 * 1024 * 1024) fail(413, 'Permintaan terlalu besar.');
    chunks.push(chunk);
  }
  if (!size) return {};
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'Kirim data dalam format JSON.');
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString());
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {}
  fail(400, 'Data JSON tidak valid.');
}

export function createApi({ dataDir = '.local' } = {}) {
  const db = openDatabase(dataDir);
  const saveShop = shop => {
    db.prepare('UPDATE shops SET doc=? WHERE id=?').run(JSON.stringify(shop), shop.id);
    return shop;
  };
  function getShop(id) {
    const row = db.prepare('SELECT doc FROM shops WHERE id=?').get(id);
    if (!row) fail(404, 'Toko tidak ditemukan.');
    return JSON.parse(row.doc);
  }
  function getOrder(id, user) {
    ensureRole(user);
    const row = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if (!row || (user.role === 'customer' && row.customer_id !== user.id)
        || (user.role === 'partner' && row.shop_id !== user.shopId)) fail(404, 'Pesanan tidak ditemukan.');
    return JSON.parse(row.doc);
  }

  function route(req, res, segments, body) {
    const [collection, id, resource, resourceId] = segments;
    const method = req.method;
    const token = req.headers.cookie?.split(/;\s*/).find(p => p.startsWith(sessionName + '='))?.slice(sessionName.length + 1);
    const user = token ? userView(db.prepare(`
      SELECT a.* FROM accounts a JOIN sessions s ON a.id=s.account_id
      WHERE s.digest=? AND s.expires>?`).get(digest(token), Date.now())) : null;
    const updateCookie = (value, seconds) => res.setHeader('Set-Cookie',
      sessionName + '=' + value + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + seconds);

    if (collection === 'articles' && !resource) {
      if (method === 'GET' && (!id || id === 'manage')) {
        if (id) ensureRole(user, 'admin');
        return db.prepare('SELECT * FROM articles ' + (id ? '' : 'WHERE published=1 ') + 'ORDER BY id DESC').all();
      }
      ensureRole(user, 'admin');
      if (id && !db.prepare('SELECT id FROM articles WHERE id=?').get(id)) fail(404, 'Artikel tidak ditemukan.');
      if (method === 'DELETE' && id) {
        db.prepare('DELETE FROM articles WHERE id=?').run(id);
        return {ok:true};
      }
      if ((!id && method === 'POST') || (id && method === 'PUT')) {
        const title = cleanText(body.title,'judul',150);
        const content = cleanText(body.body,'isi artikel',12000);
        if (typeof body.published !== 'boolean') fail(422,'Pilih status artikel.');
        const fields = [title,content,Number(body.published)];
        if (id) db.prepare('UPDATE articles SET title=?,body=?,published=? WHERE id=?').run(...fields,id);
        else db.prepare('INSERT INTO articles(title,body,published) VALUES (?,?,?)').run(...fields);
        return {ok:true};
      }
    }
    if (segments.length === 1 && collection === 'me' && method === 'GET') return { user: user || null };
    if (segments.length === 1 && collection === 'accounts' && method === 'GET') {
      return db.prepare('SELECT id,name,role,shop_id,username FROM accounts WHERE id=username ORDER BY rowid').all().map(userView);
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
            photo:'/images/jinja-mark.svg',active:true,services:[]};
          db.prepare('INSERT INTO shops VALUES (?,?)').run(shopId,JSON.stringify(shop));
        }
        const salt = randomBytes(16).toString('hex');
        const saved = db.prepare('INSERT INTO accounts VALUES (?,?,?,?,?,?,?) ON CONFLICT(username) DO NOTHING')
          .run(randomUUID(),username,name,shopId?'partner':'customer',shopId,salt,scryptSync(password,salt,32).toString('hex'));
        if (!saved.changes) fail(409,'Nama pengguna sudah digunakan.');
      }
      const row = db.prepare('SELECT * FROM accounts WHERE username=?').get(username);
      if (!row || !timingSafeEqual(scryptSync(password, row.salt, 32), Buffer.from(row.hash, 'hex'))) {
        fail(401, 'Nama pengguna atau kata sandi keliru.');
      }
      const newToken = randomBytes(32).toString('hex');
      if (token) db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(token));
      db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(newToken), row.id, Date.now() + lifetime * 1000);
      updateCookie(newToken, lifetime);
      return { user: userView(row) };
    }
    if (segments.length === 1 && collection === 'logout' && method === 'POST') {
      if (token) db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(token));
      updateCookie('', 0);
      return { user: null };
    }
    if (collection === 'shops') {
      if (!id && method === 'GET') {
        return db.prepare('SELECT doc FROM shops ORDER BY rowid').all().map(row => JSON.parse(row.doc))
          .filter(shop => shop.active || user?.role === 'admin' || user?.shopId === shop.id);
      }
      if (id) {
        const shop = getShop(id);
        if (method === 'GET' && !shop.active && user?.shopId !== id && user?.role !== 'admin') fail(404, 'Toko tidak ditemukan.');
        if (segments.length === 2 && method === 'GET') return shop;
        if (segments.length === 3 && resource === 'photo' && method === 'GET') {
          const photo = db.prepare('SELECT * FROM photos WHERE shop_id=?').get(id);
          if (!photo) fail(404, 'Foto tidak ditemukan.');
          res.setHeader('Content-Type', photo.mime);
          res.end(Buffer.from(photo.bytes));
          return;
        }
        if (segments.length === 3 && resource === 'active' && method === 'PATCH') {
          ensureRole(user, 'admin');
          if (typeof body.active !== 'boolean') fail(422, 'Status toko tidak valid.');
          return saveShop({ ...shop, active: body.active });
        }
        ensureRole(user, 'partner');
        if (user.shopId !== id) fail(403, 'Anda hanya dapat mengelola toko sendiri.');
        if (segments.length === 2 && method === 'PATCH') {
          for (const key of ['name','area','address','hours']) {
            if (body[key] !== undefined) shop[key] = cleanText(body[key], key, 160);
          }
          if (body.qris !== undefined) {
            const address=cleanText(body.qris,'URL gambar QRIS',1500);
            if (!URL.canParse(address) || new URL(address).protocol !== 'https:') fail(422,'Gunakan URL HTTPS gambar QRIS toko.');
            shop.qris=address;
          }
          if (body.account !== undefined) {
            const {bank,number,holder} = body.account || {};
            if (!['BNI','BCA','Mandiri'].includes(bank) || !/^\d{8,20}$/.test(String(number))) fail(422,'Periksa bank dan nomor rekening.');
            shop.accounts = [...(shop.accounts || []).filter(a=>a.bank!==bank),{bank,number:String(number),holder:cleanText(holder,'nama pemilik rekening',100)}];
          }
          if (body.photo !== undefined) {
            const photo = readPhoto(body.photo);
            db.prepare(`INSERT INTO photos VALUES (?,?,?,?) ON CONFLICT(shop_id) DO UPDATE
              SET digest=excluded.digest, mime=excluded.mime, bytes=excluded.bytes`)
              .run(id, photo.digest, photo.mime, photo.bytes);
            shop.photo = '/api/shops/' + id + '/photo?v=' + photo.digest.slice(0,16);
          }
          return saveShop(shop);
        }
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
    if (collection === 'orders') {
      ensureRole(user);
      if (!id && method === 'GET') {
        const clauses = { admin: ['',[]], partner: [' WHERE shop_id=?',[user.shopId]], customer: [' WHERE customer_id=?',[user.id]] };
        const [where, args] = clauses[user.role];
        return db.prepare('SELECT doc FROM orders' + where + ' ORDER BY rowid DESC').all(...args)
          .map(row => JSON.parse(row.doc));
      }
      if (!id && method === 'POST') {
        ensureRole(user, 'customer');
        const key = cleanText(body.requestId, 'identitas permintaan', 160);
        const prior = db.prepare('SELECT doc FROM orders WHERE customer_id=? AND request_id=?').get(user.id, key);
        if (prior) {
          const existing = JSON.parse(prior.doc);
          const sameItems = Array.isArray(body.items) && body.items.length === existing.items.length
            && existing.items.every((item, i) => item.serviceId === body.items[i]?.serviceId && item.quantity === body.items[i]?.quantity);
          if (body.shopId !== existing.shopId || !sameItems) fail(409, 'Identitas permintaan sudah digunakan untuk pesanan lain.');
          return existing;
        }
        const order = makeOrder(user, getShop(cleanText(body.shopId, 'toko')), body);
        order.prepaid = true;
        order.status = 'Menunggu pembayaran';
        db.prepare('INSERT INTO orders VALUES (?,?,?,?,?)').run(order.id, order.shopId, user.id, key, JSON.stringify(order));
        return order;
      }
      if (id) {
        const order = getOrder(id, user);
        if (segments.length === 2 && method === 'GET') return order;
        if (segments.length === 3 && resource === 'action' && method === 'POST') {
          if (body.action === 'invoice') {
            ensureRole(user,'customer');
            if (!(order.prepaid && order.status==='Menunggu pembayaran') && !['Diproses','Selesai'].includes(order.status)) fail(409,'Tagihan tersedia setelah total akhir ditetapkan.');
            const shop=getShop(order.shopId);
            const methods=[...(shop.accounts||[])];
            if(shop.qris) methods.push({bank:'QRIS',holder:shop.name,number:'',qr:shop.qris});
            if (!methods.length && /^[1-8]$/.test(shop.id))
              methods.push(...['BNI','BCA','Mandiri','QRIS'].map(bank=>({bank,holder:shop.name,number:'',demo:true})));
            const account=methods.find(a=>a.bank===body.bank);
            if (!order.payment && !account) fail(409,'Rekening bank ini belum disiapkan mitra.');
            order.payment ??= {...account,amount:order.total,status:'Menunggu transfer'};
          } else if (body.action === 'transferred') {
            ensureRole(user,'customer');
            if(order.payment?.status!=='Menunggu transfer') fail(409,'Tagihan tidak menunggu transfer.');
            order.payment.status='Menunggu verifikasi';
            if(order.prepaid) order.status='Menunggu konfirmasi';
          } else if (body.action === 'verify-transfer') {
            ensureRole(user,'partner');
            if(order.payment?.status!=='Menunggu verifikasi') fail(409,'Belum ada konfirmasi transfer pelanggan.');
            order.payment.status='Lunas';
            if(order.prepaid) order.status='Diterima';
          } else {
            if(order.prepaid && order.payment?.status!=='Lunas') fail(409,'Verifikasi pembayaran terlebih dahulu.');
            changeOrder(order, user, body);
          }
          db.prepare('UPDATE orders SET doc=? WHERE id=?').run(JSON.stringify(order), id);
          return order;
        }
      }
    }
    fail(404, 'Halaman tidak ditemukan.');
  }

  // Mutations are synchronous inside a single SQLite transaction, after parsing the request.
  async function middleware(req, res, next) {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!pathname.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
      const remote = req.socket.remoteAddress;
      if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)) fail(403, 'Demo ini tersedia melalui localhost.');
      const segments = pathname.slice(5).split('/').filter(Boolean);
      const body = req.method === 'GET' ? {} : await readBody(req);
      const operation = () => route(req, res, segments, body);
      const result = req.method === 'GET' ? operation() : transaction(db, operation);
      if (!res.writableEnded) res.end(JSON.stringify(result));
    } catch (error) {
      if (!error.status) console.error('JINJA API:', error.message);
      res.statusCode = error.status || 500;
      res.end(JSON.stringify({ error: error.status ? error.message : 'Terjadi kesalahan pada server.' }));
    }
  }
  middleware.close = () => db.close();
  return middleware;
}
