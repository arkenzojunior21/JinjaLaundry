import {spawnSync} from 'node:child_process';
import {mkdirSync,renameSync,rmSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {connect} from './postgres.mjs';

// Buat nama cadangan unik agar dua proses berdekatan tidak menimpa berkas yang sama.
const dir = process.env.BACKUP_DIR || '.local/backups';
mkdirSync(dir,{recursive:true});
const name = path.join(dir,'jinja-'+new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)+'.dump');
// Tulis ke berkas sementara terlebih dahulu. Berkas .dump hanya boleh muncul sesudah proses berhasil.
const partial = name+'.partial';
const url = new URL(process.env.DATABASE_URL);
const env = {...process.env, PGHOST:url.hostname, PGPORT:url.port || '5432', PGUSER:decodeURIComponent(url.username),
  PGPASSWORD:decodeURIComponent(url.password), PGDATABASE:decodeURIComponent(url.pathname.slice(1))};
if (url.searchParams.has('sslmode')) env.PGSSLMODE=url.searchParams.get('sslmode');
try {
  const pool=connect();
  let schema;
  try {schema=(await pool.query('SELECT current_schema() AS name')).rows[0].name} finally {await pool.end()}
  if(!schema || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema))throw new Error('Skema database tidak dikenali.');
  const result = spawnSync('pg_dump',['--format=custom','--schema','"'+schema+'"','--file',partial],{env,stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Backup PostgreSQL gagal.');
  renameSync(partial,name);
  console.log(name);
} finally { rmSync(partial,{force:true}); }
