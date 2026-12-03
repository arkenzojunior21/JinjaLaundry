import {randomBytes,scryptSync} from 'node:crypto';
import {transaction} from './postgres.mjs';
// Names, addresses, coordinates and rates are illustrative demo fixtures.
const stores = [
  ['Bening Laundry', 'Gubeng', -7.2783, 112.7525, 7000],
  ['Lipat Rapi', 'Tegalsari', -7.2733, 112.7369, 6500],
  ['Busa Ceria', 'Wonokromo', -7.3030, 112.7370, 7500],
  ['Kilo Ceria', 'Sukolilo', -7.2913, 112.7884, 6000],
  ['Ruang Cuci', 'Rungkut', -7.3247, 112.7792, 7000],
  ['Mekar Laundry', 'Genteng', -7.2552, 112.7449, 8000],
  ['Linen Pagi', 'Dukuh Pakis', -7.2916, 112.7078, 8500],
  ['Segar Setrika', 'Mulyorejo', -7.2676, 112.7802, 7000],
];

export const DEMO_PASSWORD = 'JinjaDemo123!';

export async function seedDemo(pool) {
  await transaction(pool, async db => {
    await db.query('LOCK TABLE shops, accounts, articles IN SHARE ROW EXCLUSIVE MODE');
    if ((await db.query('SELECT 1 FROM accounts LIMIT 1')).rowCount) return;
    await db.query('INSERT INTO articles(title,body,published) VALUES ($1,$2,1)', ["Memilih layanan kiloan atau satuan", "Untuk cucian harian, bandingkan tarif per kilogram. Untuk selimut atau barang tertentu, periksa tarif per item di katalog toko. Lihat juga estimasi pengerjaannya sebelum memesan."]);
    await db.query('INSERT INTO articles(title,body,published) VALUES ($1,$2,1)', ["Membaca estimasi setelah cucian ditimbang", "Berat saat memesan adalah perkiraan. Setelah mitra menimbang cucian, buka Pesanan saya untuk melihat berat aktual dan meninjau perubahan total."]);
    const addAccount = async (username, name, role, shopId = null) => {
      const salt = randomBytes(16).toString('hex');
      const hash = scryptSync(DEMO_PASSWORD, salt, 32).toString('hex');
      await db.query('INSERT INTO accounts VALUES ($1,$2,$3,$4,$5,$6,$7)', [username,username,name,role,shopId,salt,hash]);
    };
    for (const [i,[name, area, lat, lng, price]] of stores.entries()) {
      const id = String(i + 1);
      const services = [
        { id: id + '-lipat', name: 'Cuci lipat', unit: 'kg', price, eta: '2 hari', available: true },
        { id: id + '-setrika', name: 'Cuci setrika', unit: 'kg', price: price + 2500, eta: '3 hari', available: true },
        { id: id + '-selimut', name: 'Selimut', unit: 'pcs', price: 18000 + 500 * i, eta: '3 hari', available: true },
      ];
      const shop = { id, name, area, lat, lng, address: area + ', Surabaya',
        hours: '08.00–19.00', active: true, photo: '/images/shop-' + id + '.webp', services };
      await db.query('INSERT INTO shops(id,doc) VALUES ($1,$2)', [id,shop]);
      await addAccount('mitra' + id, name, 'partner', id);
    }
    await addAccount('pelanggan', 'Ayu', 'customer');
    await addAccount('pelanggan2', 'Dimas', 'customer');
    await addAccount('admin', 'Admin Jinja', 'admin');
  });
}
