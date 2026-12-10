import pg from 'pg';
import {readFile} from 'node:fs/promises';

export function connect(options = {}) {
  if (!process.env.DATABASE_URL) throw new Error('Siapkan DATABASE_URL sebelum menjalankan backend.');
  return new pg.Pool({connectionString:process.env.DATABASE_URL, ...options});
}

export async function transaction(pool, operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function migrate(pool) {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await transaction(pool, async client => {
    await client.query('SELECT pg_advisory_xact_lock(9821456)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const {rows}=await client.query('SELECT max(version) AS version FROM schema_migrations');
    if(rows[0].version>3)throw new Error('Skema lebih baru daripada aplikasi. Gunakan versi aplikasi yang sesuai.');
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
  });
}
