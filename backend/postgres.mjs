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
    await client.query(sql);
  });
}
