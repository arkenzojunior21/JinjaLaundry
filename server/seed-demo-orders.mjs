import { openDatabase, transaction } from './database.mjs';
import { changeOrder, makeOrder } from './domain.mjs';

const db = openDatabase(process.env.JINJA_DATA_DIR || '.local');
const ages = [24, 18, 12, 8, 6, 4, 2, 1, 0, 0, 0];
const now = Date.now();
try {
  const added = transaction(db, () => {
    let added = 0;
    const insert = db.prepare('INSERT INTO orders VALUES (?,?,?,?,?)');
    for (let store = 1; store <= 8; store++) {
      const shop = JSON.parse(db.prepare('SELECT doc FROM shops WHERE id=?').get(String(store)).doc);
      const available = shop.services.filter(s => s.available);
      if (!shop.active || !available.length) continue;
      for (const [index, age] of ages.entries()) {
        const id = 'JL-DEMO-' + store + '-' + String(index + 1).padStart(2, '0');
        if (db.prepare('SELECT 1 FROM orders WHERE id=?').get(id)) continue;
        const customer = db.prepare('SELECT id,name,role FROM accounts WHERE username=?')
          .get(index % 2 ? 'pelanggan2' : 'pelanggan');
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
          if (index < 8) changeOrder(order, partner, {action:'finish'});
        }
        insert.run(id,shop.id,customer.id,id,JSON.stringify(order));
        added++;
      }
    }
    return added;
  });
  console.log(added+' pesanan demo ditambahkan.');
} finally { db.close(); }
