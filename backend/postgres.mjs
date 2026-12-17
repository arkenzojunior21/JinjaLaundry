import {evidenceSql} from './evidence.mjs';
import {preferencesSql} from './preferences.mjs';
import {updateCommission} from './commission.mjs';
import {completeCatalog} from './catalog.mjs';
import pg from 'pg';
import {readFile} from 'node:fs/promises';

// Pool memakai ulang koneksi. Alamat database diambil dari lingkungan agar kredensial tidak masuk kode.
export function connect(options = {}) {
  if (!process.env.DATABASE_URL) throw new Error('Siapkan DATABASE_URL sebelum menjalankan backend.');
  return new pg.Pool({connectionString:process.env.DATABASE_URL, ...options});
}

// Satu transaksi harus memakai satu koneksi yang sama dari BEGIN sampai COMMIT atau ROLLBACK.
export async function transaction(pool, operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    // Semua perintah dalam callback sukses. PostgreSQL sekarang dapat menetapkan perubahannya.
    await client.query('COMMIT');
    return result;
  } catch (error) {
    // Jika satu langkah gagal, batalkan perubahan sebelumnya dan teruskan kesalahan ke pemanggil.
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// schema.sql membentuk struktur awal. Perubahan bertahap di bawah menangani instalasi yang lebih lama.
export async function migrate(pool) {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await transaction(pool, async client => {
    // Kunci migrasi mencegah dua proses memperbarui skema bersamaan.
    await client.query('SELECT pg_advisory_xact_lock(9821456)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const {rows}=await client.query('SELECT max(version) AS version FROM schema_migrations');
    if(rows[0].version>15)throw new Error('Skema lebih baru daripada aplikasi. Gunakan versi aplikasi yang sesuai.');
    if(!rows[0].version){
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES(1)');
    }
    if((rows[0].version??0)<2){
      await client.query(`CREATE TABLE reconciliation_refs (
        account_scope text NOT NULL, reference text NOT NULL, order_id text NOT NULL REFERENCES orders(id),
        amount bigint NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(account_scope,reference))`);
      await client.query('INSERT INTO schema_migrations(version) VALUES(2)');
    }
    if((rows[0].version??0)<3){
      await client.query(`CREATE TABLE order_reviews (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        order_id text NOT NULL UNIQUE REFERENCES orders(id),
        rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment text NOT NULL CHECK(length(comment)<=500),
        demo boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
      )`);
      await client.query('INSERT INTO schema_migrations(version) VALUES(3)');
    }
    if((rows[0].version??0)<4){
      await client.query('CREATE UNIQUE INDEX accounts_verified_email_unique ON accounts(lower(verified_email)) WHERE verified_email IS NOT NULL');
      await client.query('INSERT INTO schema_migrations(version) VALUES(4)');
    }
    if((rows[0].version??0)<5){
      await client.query('ALTER TABLE accounts ADD COLUMN primary_email text');
      await client.query('UPDATE accounts SET primary_email=verified_email WHERE verified_email IS NOT NULL');
      await client.query('CREATE UNIQUE INDEX accounts_primary_email_unique ON accounts(lower(primary_email)) WHERE primary_email IS NOT NULL');
      await client.query('INSERT INTO schema_migrations(version) VALUES(5)');
    }
    if((rows[0].version??0)<6){
      await client.query(`CREATE TABLE account_profiles (
        account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        phone text NOT NULL DEFAULT '', photo text NOT NULL DEFAULT '')`);
      await client.query('INSERT INTO schema_migrations(version) VALUES(6)');
    }
    if ((rows[0].version ?? 0) < 7) {
      await client.query(await readFile(new URL('./commission.sql', import.meta.url), 'utf8'));
      const legacy = await client.query('SELECT id, doc FROM orders FOR UPDATE');
      for (const {id, doc} of legacy.rows) {
        await client.query('UPDATE orders SET doc=$1 WHERE id=$2', [updateCommission(doc), id]);
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES(7)');
    }
    if ((rows[0].version ?? 0) < 8) {
      const shops = await client.query('SELECT id,doc FROM shops FOR UPDATE');
      for (const {id,doc} of shops.rows) {
        const demo = /^demo-toko-|^[1-8]$/.test(id);
        doc.services = completeCatalog(doc.services || [], demo);
        await client.query('UPDATE shops SET doc=$1 WHERE id=$2',[doc,id]);
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES(8)');
    }
    if ((rows[0].version ?? 0) < 9) {
      // Hapus pilihan handuk dari katalog toko. Nota memakai salinan item pada pesanan.
      const shops = await client.query('SELECT id,doc FROM shops FOR UPDATE');
      for (const {id,doc} of shops.rows) {
        const services = (doc.services || []).filter(item => !['handuk','handuk besar'].includes(item.name.trim().toLowerCase()));
        if (services.length !== doc.services?.length) {
          await client.query('UPDATE shops SET doc=$1 WHERE id=$2',[{...doc,services},id]);
        }
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES(9)');
    }
    if ((rows[0].version ?? 0) < 10) {
      await client.query(`
        CREATE TABLE IF NOT EXISTS shop_resources(
          id uuid PRIMARY KEY, shop_id text NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
          kind text NOT NULL, name text NOT NULL, doc jsonb NOT NULL, revision integer NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX IF NOT EXISTS shop_resources_name ON shop_resources(shop_id,kind,lower(name));
        ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_role_check;
        ALTER TABLE accounts ADD CONSTRAINT accounts_role_check CHECK(role IN ('customer','partner','admin','courier'));
        UPDATE orders SET doc=jsonb_set(doc,'{availableAmount}','0') WHERE doc->>'status'='Sudah diserahkan';
        INSERT INTO schema_migrations(version) VALUES(10)
      `);
    }
    if ((rows[0].version ?? 0) < 11) {
      await client.query(preferencesSql);
      await client.query(`
        ALTER TABLE accounts ADD COLUMN IF NOT EXISTS referral_code text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),
          ADD COLUMN IF NOT EXISTS referred_by text REFERENCES accounts(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS reminder_days integer,
          ADD COLUMN IF NOT EXISTS reminder_due date;
        CREATE UNIQUE INDEX IF NOT EXISTS accounts_referral_code ON accounts(referral_code);
        INSERT INTO schema_migrations(version) VALUES(11)
      `);
    }
    if ((rows[0].version ?? 0) < 12) {
      await client.query(evidenceSql);
      await client.query(`
        CREATE TABLE IF NOT EXISTS laundry_plans(
          customer_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
          order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          days integer NOT NULL CHECK(days IN (7,14,30)),
          due date NOT NULL, paused boolean NOT NULL DEFAULT false
        );
        INSERT INTO schema_migrations(version) VALUES(12)
      `);
    }
    if ((rows[0].version ?? 0) < 13) {
      await client.query(`
        ALTER TABLE order_reviews ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS moderation_reason text,
          ADD COLUMN IF NOT EXISTS moderation_version integer NOT NULL DEFAULT 0;
        CREATE TABLE IF NOT EXISTS checkout_starts(
          day date NOT NULL, customer_key bytea NOT NULL, started_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY(day,customer_key)
        );
        INSERT INTO schema_migrations(version) VALUES(13)
      `);
    }
    if ((rows[0].version ?? 0) < 14) {
      await client.query(`
        CREATE OR REPLACE FUNCTION pg_temp.local_mobile(value text) RETURNS text LANGUAGE sql AS $$
          SELECT CASE WHEN digits ~ '^08[0-9]{6,13}$' THEN digits ELSE value END
          FROM (SELECT regexp_replace(translate(value, ' ()-', ''), '^\\+?628', '08') AS digits) normalized
        $$;
        UPDATE account_profiles SET phone=pg_temp.local_mobile(phone)
          WHERE phone IS DISTINCT FROM pg_temp.local_mobile(phone);
        UPDATE shop_resources SET doc=jsonb_set(doc,'{phone}',to_jsonb('0800000000'||right(doc->>'phone',2)))
          WHERE kind='courier' AND doc->>'sample'='true' AND translate(doc->>'phone',' ()-','') ~ '^\\+120255501[0-9]{2}$';
        UPDATE shop_resources SET doc=jsonb_set(doc,'{phone}',to_jsonb(pg_temp.local_mobile(doc->>'phone')))
          WHERE kind='courier' AND doc->>'phone' IS DISTINCT FROM pg_temp.local_mobile(doc->>'phone')
      `);
      for (const path of ['{reservation,phone}','{delivery,pickupCourierPhone}','{delivery,returnCourierPhone}']) {
        await client.query(`UPDATE orders SET doc=jsonb_set(doc,$1::text[],to_jsonb(pg_temp.local_mobile(doc#>>$1::text[])))
          WHERE doc#>>$1::text[] IS DISTINCT FROM pg_temp.local_mobile(doc#>>$1::text[])`,[path]);
      }
      await client.query('INSERT INTO schema_migrations(version) VALUES(14)');
    }
    if((rows[0].version??0)<15){
      await client.query(`CREATE TABLE IF NOT EXISTS signup_codes(
        email text PRIMARY KEY, digest text NOT NULL, expires_at timestamptz NOT NULL
      );
      CREATE INDEX IF NOT EXISTS signup_codes_expiry ON signup_codes(expires_at);
      INSERT INTO schema_migrations(version) VALUES(15)`);
    }
  });
}
