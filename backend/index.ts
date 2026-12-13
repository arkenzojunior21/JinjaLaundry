import {access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import staticFiles from '@fastify/static';
import {connect, migrate} from './postgres.mjs';
import {createApi} from './api.mjs';

// Cegah server produksi berjalan dengan konfigurasi akun demo.
const demo = process.env.JINJA_DEMO === '1';
if (demo && process.env.NODE_ENV === 'production') throw new Error('Nonaktifkan mode demo di produksi.');
if (process.env.NODE_ENV==='production' && process.env.PUBLIC_ORIGIN) {
  const publicUrl=new URL(process.env.PUBLIC_ORIGIN);
  if (publicUrl.protocol!=='https:' || publicUrl.origin!==process.env.PUBLIC_ORIGIN)
    throw new Error('PUBLIC_ORIGIN produksi harus berupa origin HTTPS tanpa path.');
}
// Siapkan koneksi dan selesaikan migrasi sebelum ada permintaan yang membaca tabel.
const pool = connect();
await migrate(pool);
if (process.env.NODE_ENV === 'production') {
  const demoAccounts = await pool.query("SELECT 1 FROM accounts WHERE id=username AND username ~ '^(admin|mitra[1-8]|pelanggan2?)$' LIMIT 1");
  if (demoAccounts.rowCount) throw new Error('Gunakan database produksi terpisah dari akun demo.');
}
// Teruskan pool ke Fastify. Pada konfigurasi tertentu server ini juga menyajikan hasil build Vite.
const app = createApi({pool, demo, logger:true,maintenance:!demo});
if (process.env.SERVE_FRONTEND === '1') {
  const root = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
  await access(new URL('../frontend/dist/index.html', import.meta.url));
  await app.register(staticFiles, {root});
}
// Tangani sinyal berhenti agar aplikasi punya kesempatan untuk menutup sumber daya.
for (const signal of ['SIGINT','SIGTERM'] as const) {
  process.once(signal, () => { void app.close(); });
}
// Port dari lingkungan deployment didahulukan. Saat lokal, periksa API_PORT jika frontend gagal menghubungi backend.
await app.listen({port:Number(process.env.PORT || process.env.API_PORT || 3001), host:process.env.API_HOST || '127.0.0.1'});
