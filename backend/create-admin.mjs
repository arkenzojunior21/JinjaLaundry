import {randomUUID} from 'node:crypto';
import {passwordFields} from './auth.mjs';
import {connect,migrate} from './postgres.mjs';

// Baca identitas admin dari konfigurasi saat perintah dijalankan. Jangan menuliskan sandi di berkas ini.
const username = process.env.ADMIN_USERNAME?.trim().toLowerCase() || '';
const password = process.env.ADMIN_PASSWORD || '';
const scopes=process.env.ADMIN_SCOPES?.split(',').map(s=>s.trim())||null;
// Batasi izin yang bisa diberikan ke daftar cakupan yang dikenal aplikasi.
if(scopes?.some(s=>!['access','partners','finance','support'].includes(s)))throw new Error('Periksa ADMIN_SCOPES.');
if (!/^[a-z0-9_]{3,40}$/.test(username) || password.trim().length < 8 || password.length > 200)
  throw new Error('Atur ADMIN_USERNAME dan ADMIN_PASSWORD (8 sampai 200 karakter).');
const pool = connect();
try {
  await migrate(pool);
  const {salt,hash}=await passwordFields(password);
  await pool.query('INSERT INTO accounts(id,username,name,role,salt,hash,admin_scopes) VALUES ($1,$2,$2,$3,$4,$5,$6)',
    [randomUUID(),username,'admin',salt,hash,scopes]);
  console.log('Akun admin dibuat.');
} finally { await pool.end(); }
