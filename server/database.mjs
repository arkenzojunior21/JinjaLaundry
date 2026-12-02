import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';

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

export function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function openDatabase(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'jinja.sqlite'));
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY, doc TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS photos (
      shop_id TEXT PRIMARY KEY REFERENCES shops(id), digest TEXT NOT NULL,
      mime TEXT NOT NULL, bytes BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      role TEXT NOT NULL, shop_id TEXT REFERENCES shops(id), salt TEXT NOT NULL, hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, shop_id TEXT NOT NULL REFERENCES shops(id),
      customer_id TEXT NOT NULL REFERENCES accounts(id), request_id TEXT NOT NULL,
      doc TEXT NOT NULL, UNIQUE(customer_id, request_id)
    );
  `);
  transaction(db, () => {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='articles'").get()) {
      db.exec('CREATE TABLE articles (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, published INTEGER NOT NULL)');
      const insert = db.prepare('INSERT INTO articles(title,body,published) VALUES (?,?,1)');
      insert.run("Memilih layanan kiloan atau satuan", "Untuk cucian harian, bandingkan tarif per kilogram. Untuk selimut atau barang tertentu, periksa tarif per item di katalog toko. Lihat juga estimasi pengerjaannya sebelum memesan.");
      insert.run("Membaca estimasi setelah cucian ditimbang", "Berat saat memesan adalah perkiraan. Setelah mitra menimbang cucian, buka Pesanan saya untuk melihat berat aktual dan meninjau perubahan total.");
    }
    if (db.prepare('SELECT COUNT(*) AS n FROM shops').get().n) return;
    const addAccount = (username, name, role, shopId = null) => {
      const salt = randomBytes(16).toString('hex');
      const hash = scryptSync(DEMO_PASSWORD, salt, 32).toString('hex');
      db.prepare('INSERT INTO accounts VALUES (?,?,?,?,?,?,?)')
        .run(username, username, name, role, shopId, salt, hash);
    };
    stores.forEach(([name, area, lat, lng, price], i) => {
      const id = String(i + 1);
      const services = [
        { id: id + '-lipat', name: 'Cuci lipat', unit: 'kg', price, eta: '2 hari', available: true },
        { id: id + '-setrika', name: 'Cuci setrika', unit: 'kg', price: price + 2500, eta: '3 hari', available: true },
        { id: id + '-selimut', name: 'Selimut', unit: 'pcs', price: 18000 + 500 * i, eta: '3 hari', available: true },
      ];
      const shop = { id, name, area, lat, lng, address: area + ', Surabaya',
        hours: '08.00–19.00', active: true, photo: '/images/shop-' + id + '.webp', services };
      db.prepare('INSERT INTO shops VALUES (?,?)').run(id, JSON.stringify(shop));
      addAccount('mitra' + id, name, 'partner', id);
    });
    addAccount('pelanggan', 'Ayu', 'customer');
    addAccount('pelanggan2', 'Dimas', 'customer');
    addAccount('admin', 'Admin Jinja', 'admin');
  });
  return db;
}
