import {fail} from './domain.mjs';

// Lonceng dan antrean push memakai klasifikasi peristiwa yang sama.
// Pengaturan akun tidak mengubah riwayat pesanan atau status langganan tiap perangkat.
export const preferencesSql=`
  CREATE TABLE IF NOT EXISTS notification_preferences (
    account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    orders boolean NOT NULL, production boolean NOT NULL, support boolean NOT NULL
  );
  CREATE OR REPLACE FUNCTION notification_enabled(owner_id text, event_text text)
    RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT coalesce((SELECT CASE
      WHEN event_text LIKE 'Produksi · %' THEN production
      WHEN event_text LIKE 'Laporan pelanggan · %' OR event_text LIKE 'Tanggapan · %' THEN support
      ELSE orders END FROM notification_preferences WHERE account_id=owner_id),true)
  $$;
  CREATE OR REPLACE FUNCTION enqueue_order_notification() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    INSERT INTO push_queue(event_id,endpoint)
    SELECT NEW.id,d.endpoint FROM orders o JOIN accounts a
      ON (a.role='customer' AND a.id=o.customer_id) OR (a.role='partner' AND a.shop_id=o.shop_id)
    JOIN sessions s ON s.account_id=a.id JOIN push_devices d ON d.session_digest=s.digest
    WHERE o.id=NEW.order_id AND s.expires>extract(epoch FROM now())*1000 AND NOT a.suspended
      AND notification_enabled(a.id,NEW.description);
    RETURN NEW;
  END $$;
`;

export async function preferences(db,user,method,body){
  if(!['customer','partner'].includes(user?.role))fail(403,'Notifikasi pesanan tersedia untuk pelanggan dan mitra.');
  if(method==='GET'){
    const {rows}=await db.query('SELECT orders,production,support FROM notification_preferences WHERE account_id=$1',[user.id]);
    return rows[0]??{orders:true,production:true,support:true};
  }
  if(method!=='PUT'||!body||Object.keys(body).length!==3||
    !['orders','production','support'].every(key=>typeof body[key]==='boolean'))
    fail(422,'Periksa pilihan notifikasi.');
  const {rows}=await db.query(`
    INSERT INTO notification_preferences(account_id,orders,production,support) VALUES ($1,$2,$3,$4)
    ON CONFLICT(account_id) DO UPDATE SET orders=excluded.orders,production=excluded.production,support=excluded.support
    RETURNING orders,production,support`,[user.id,body.orders,body.production,body.support]);
  await db.query(`
    DELETE FROM push_queue q USING push_devices d,sessions s,order_events e
    WHERE q.endpoint=d.endpoint AND d.session_digest=s.digest AND e.id=q.event_id
      AND s.account_id=$1 AND NOT notification_enabled(s.account_id,e.description)`,[user.id]);
  return rows[0];
}
