import {scryptSync,randomBytes,randomUUID} from 'node:crypto';
import {connect,migrate} from './postgres.mjs';

const username = process.env.ADMIN_USERNAME?.trim().toLowerCase() || '';
const password = process.env.ADMIN_PASSWORD || '';
if (!/^[a-z0-9_]{3,40}$/.test(username) || password.length < 12 || password.length > 200)
  throw new Error('Atur ADMIN_USERNAME dan ADMIN_PASSWORD (12 sampai 200 karakter).');
const pool = connect();
try {
  await migrate(pool);
  const salt = randomBytes(16).toString('hex');
  await pool.query('INSERT INTO accounts(id,username,name,role,salt,hash) VALUES ($1,$2,$2,$3,$4,$5)',
    [randomUUID(),username,'admin',salt,scryptSync(password,salt,32).toString('hex')]);
  console.log('Akun admin dibuat.');
} finally { await pool.end(); }
