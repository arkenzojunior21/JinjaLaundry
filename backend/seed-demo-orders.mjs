import {snapshotCommission} from './commission.mjs';
import { connect, migrate, transaction } from './postgres.mjs';
import {seedReviewVisits} from './demo-reviews.mjs';
import {seedDemo} from './demo-fixtures.mjs';
import { changeOrder, makeOrder } from './domain.mjs';

// Periksa mode lingkungan sebelum menambahkan transaksi contoh.
if (process.env.JINJA_DEMO !== '1' || process.env.NODE_ENV === 'production') throw new Error('Aktifkan mode demo lokal terlebih dahulu.');
const pool = connect();
const ages = [24, 18, 12, 8, 6, 4, 2, 1, 0, 0, 0];
const now = Date.now();
try {
  await migrate(pool);
  await seedDemo(pool);
  const reviewed=await seedReviewVisits(pool);
  console.log(reviewed+" pembelian dengan ulasan ditambahkan.");
  const added = process.argv.includes("--reviews-only")?0:await transaction(pool, async db => {
    let added = 0;

    for (let store = 1; store <= 8; store++) {
      const shop = (await db.query('SELECT doc FROM shops WHERE id=$1',[String(store)])).rows[0]?.doc;
      if (!shop) continue;
      const available = shop.services.filter(s => s.available);
      if (!shop.active || !available.length) continue;
      for (const [index, age] of ages.entries()) {
        // Gunakan id pesanan demo yang bisa dikenali saat memeriksa hasil latihan.
        const id = 'JL-DEMO-' + store + '-' + String(index + 1).padStart(2, '0');

        const customer = (await db.query('SELECT id,name,role FROM accounts WHERE username=$1',[index % 2 ? 'pelanggan2' : 'pelanggan'])).rows[0];
        const service = available[(index + store) % available.length];
        const quantity = service.unit === 'kg' ? 2 + (index + store) % 6 : 1 + index % 2;
        const order = makeOrder(customer, shop, {items:[{serviceId:service.id, quantity}]});
        order.id = id;
        order.createdAt = new Date(now - age * 86400000 - (store + index) * 60000).toISOString();
        const partner = {role:'partner', shopId:shop.id};
        if (index < 10) changeOrder(order, partner, {action:'accept'});
        if (index < 9) {
          if (service.unit === 'kg') changeOrder(order, partner, {action:'weigh',actualQuantities:{[service.id]:quantity}});
          changeOrder(order, partner, {action:'process'});
          order.payment = {bank:['BNI','BCA','Mandiri'][index % 3],number:'DEMO',holder:'Simulasi '+shop.name,
            amount:order.total,status:index === 8 ? 'Menunggu verifikasi' : 'Lunas'};
          if (index < 8) {
            order.payment.verifiedAt=new Date(Date.parse(order.createdAt)+60000).toISOString();
            order.payment.verifiedBy='mitra'+store;
            changeOrder(order, partner, {action:'finish'});
            order.readyAt=new Date(Date.parse(order.createdAt)+3600000).toISOString();
          }
        }
        await snapshotCommission(db, order);
        added += (await db.query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[id,shop.id,customer.id,id,order])).rowCount;
        if (index < 8) await db.query(`
          UPDATE orders SET doc=jsonb_set(doc,'{payment,verifiedAt}',to_jsonb(((doc->>'createdAt')::timestamptz + interval '1 minute')))
          WHERE id=$1 AND request_id=$1 AND doc->'payment'->>'number'='DEMO'
            AND doc->'payment'->>'status'='Lunas' AND doc->'payment'->>'verifiedAt' IS NULL
        `,[id]);
      }
    }
    return added;
  });
  console.log(added+' pesanan demo ditambahkan.');
} finally { await pool.end(); }
