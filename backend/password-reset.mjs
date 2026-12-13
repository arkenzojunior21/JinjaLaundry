import {randomBytes,createHash} from 'node:crypto';
import {connect,migrate,transaction} from './postgres.mjs';

// Perintah pemulihan akun dijalankan dari terminal. Identitas tujuan diperoleh dari lingkungan proses.
const username=process.argv[2]?.trim().toLowerCase();
if (!username) throw new Error('Berikan nama pengguna yang telah diverifikasi oleh operator.');
const pool=connect();
try {
  await migrate(pool);
  const token=randomBytes(32).toString('hex');
  const digest=createHash('sha256').update(token).digest('hex');
  // Satukan perubahan yang saling bergantung agar kegagalan tidak meninggalkan akun dalam keadaan setengah diperbarui.
  await transaction(pool,async db=>{
    const {rows}=await db.query('SELECT id FROM accounts WHERE username=$1 FOR UPDATE',[username]);
    if (!rows.length) throw new Error('Akun tidak ditemukan.');
    await db.query(`INSERT INTO password_resets(account_id,digest,expires_at) VALUES($1,$2,now()+interval '15 minutes')
      ON CONFLICT(account_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at`,[rows[0].id,digest]);
  });
  console.log('Kode pemulihan sekali pakai (15 menit): '+token);
} finally { await pool.end(); }
