import {randomUUID} from 'node:crypto';
import {connect,migrate} from './postgres.mjs';
import {seedDemo} from './demo-fixtures.mjs';

// Setiap pengujian memakai ruang data terpisah agar tidak mengubah pesanan yang dipakai saat presentasi.
export async function testDatabase({demo=true}={}) {
  const owner = connect();
  const schema = 'jinja_test_'+randomUUID().replaceAll('-','');
  await owner.query('CREATE SCHEMA '+schema);
  // Arahkan koneksi uji ke skema yang disiapkan untuk skenario ini.
  const scopedUrl=new URL(process.env.DATABASE_URL);
  scopedUrl.searchParams.set('options','-c search_path='+schema);
  const scoped = () => connect({connectionString:scopedUrl.href});
  const pool = scoped();
  async function close() {
    try { await owner.query('DROP SCHEMA '+schema+' CASCADE'); }
    finally { await owner.end(); }
  }
  try {
    const active=await pool.query('SELECT current_schema() AS name');
    if (active.rows[0].name!==schema) throw new Error('Skema pengujian tidak terisolasi.');
    await migrate(pool);
    if (demo) await seedDemo(pool);
  }
  catch (error) { await close(); throw error; }
  finally { await pool.end(); }
  async function legacyInvoice(id,bank){
    const legacy=scoped();
    try{
      const result=await legacy.query(`UPDATE orders SET doc=jsonb_set(doc,'{payment}',jsonb_build_object(
        'bank',$2::text,'status','Menunggu transfer','amount',doc->'total','holder','Fixture','number','1234567890'))
        WHERE id=$1 RETURNING doc`,[id,bank]);
      return result.rows[0].doc;
    }finally{await legacy.end()}
  }
  return {connect:scoped,close,legacyInvoice};
}
