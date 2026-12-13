import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {connect} from './postgres.mjs';

// Pilih berkas cadangan yang akan diuji. Keberadaan berkas saja belum membuktikan data bisa dibaca kembali.
const dump=process.argv[2];
if(!dump)throw new Error('Berikan file dump yang akan diperiksa.');
const source=connect();
const name='jinja_restore_check_'+randomBytes(12).toString('hex');
const url=new URL(process.env.DATABASE_URL);
const schema=(await source.query('SELECT current_schema() AS name')).rows[0].name;
const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password)};
if(url.searchParams.has('sslmode'))env.PGSSLMODE=url.searchParams.get('sslmode');
let created=false;
try{
  await source.query('CREATE DATABASE '+name+' TEMPLATE template0');
  created=true;
  const result=spawnSync('pg_restore',['--exit-on-error','--single-transaction','--no-owner','--no-acl','--dbname',name,dump],{env,stdio:'inherit'});
  if(result.error||result.status!==0)throw new Error('Pemulihan dump gagal.');
  url.pathname='/'+name;
  const restored=connect({connectionString:url.href});
  try{
    // Periksa tabel hasil pemulihan untuk memastikan cadangan dapat digunakan.
    const {rows}=await restored.query("SELECT current_schema() AS name,(SELECT count(*) FROM accounts) AS accounts,(SELECT count(*) FROM orders) AS orders,(SELECT count(*) FROM shops) AS shops");
    if(rows[0].name!==schema)throw new Error('Skema pemulihan tidak sesuai.');
    console.log('Pemulihan terverifikasi.',rows[0]);
  }finally{await restored.end()}
}finally{
  try{if(created)await source.query('DROP DATABASE '+name)}finally{await source.end()}
}
