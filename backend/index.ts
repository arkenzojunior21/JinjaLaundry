import {connect, migrate} from './postgres.mjs';
import {createApi} from './api.mjs';

const pool = connect();
await migrate(pool);
const demo = process.env.JINJA_DEMO === '1';
if (demo && process.env.NODE_ENV === 'production') throw new Error('Nonaktifkan mode demo di produksi.');
if (process.env.NODE_ENV === 'production') {
  const demoAccounts = await pool.query("SELECT 1 FROM accounts WHERE id=username AND username IN ('admin','mitra1','pelanggan') LIMIT 1");
  if (demoAccounts.rowCount) throw new Error('Gunakan database produksi terpisah dari akun demo.');
}
const app = createApi({pool, demo, logger:true});
for (const signal of ['SIGINT','SIGTERM'] as const) {
  process.once(signal, () => { void app.close(); });
}
await app.listen({port:Number(process.env.API_PORT || 3001), host:process.env.API_HOST || '127.0.0.1'});
