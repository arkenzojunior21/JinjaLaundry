import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { connect, migrate, transaction } from './postgres.mjs';

const tables = {
  shops: ['id','doc'],
  photos: ['shop_id','digest','mime','bytes'],
  accounts: ['id','username','name','role','shop_id','salt','hash'],
  sessions: ['digest','account_id','expires'],
  orders: ['id','shop_id','customer_id','request_id','doc'],
  articles: ['id','title','body','published']
};

if (!process.argv[2]) throw new Error('Berikan path file SQLite sumber.');
const source = new DatabaseSync(process.argv[2], {readOnly:true});
const pool = connect();
try {
  source.exec('BEGIN');
  await migrate(pool);
  await transaction(pool, async client => {
    await client.query('LOCK TABLE shops, photos, accounts, sessions, orders, articles IN ACCESS EXCLUSIVE MODE');
    for (const [table, columns] of Object.entries(tables)) {
      if ((await client.query('SELECT 1 FROM '+table+' LIMIT 1')).rowCount)
        throw new Error('Impor memerlukan database tujuan kosong.');
      const fields = columns.join(',');
      const params = columns.map((_,i)=>'$'+(i+1)).join(',');
      let count = 0;
      for (const row of source.prepare('SELECT '+fields+' FROM '+table+' ORDER BY rowid').iterate()) {
        const values = columns.map(col=>col==='bytes' ? Buffer.from(row[col]) : row[col]);
        const result = await client.query('INSERT INTO '+table+' ('+fields+') VALUES ('+params+') RETURNING '+fields, values);
        for (const [i, col] of columns.entries()) {
          const expected = col==='doc' ? JSON.parse(values[i]) : col==='expires' ? String(values[i]) : values[i];
          if (!isDeepStrictEqual(result.rows[0][col],expected)) throw new Error('Verifikasi gagal pada '+table+'.'+col);
        }
        count++;
      }
      console.log(table, count);
    }
    await client.query("SELECT setval(pg_get_serial_sequence('articles','id'), COALESCE(MAX(id),1), MAX(id) IS NOT NULL) FROM articles");
  });
  console.log('Impor dan verifikasi isi selesai.');
} finally {
  source.close();
  await pool.end();
}
