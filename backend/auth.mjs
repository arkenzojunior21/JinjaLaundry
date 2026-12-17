import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {fail} from './domain.mjs';

const derive=promisify(scrypt);
const dummySalt=randomBytes(16).toString('hex');
const dummyHash=Buffer.alloc(32);
const passwordOptions={N:32768,r:8,p:3,maxmem:64*1024*1024};

// Salt acak membuat dua pengguna dengan sandi sama memiliki hasil hash berbeda.
export async function passwordFields(password) {
  const salt=randomBytes(16).toString('hex');
  const hash=await derive(password,salt,32,passwordOptions);
  return {salt,hash:'s2:'+hash.toString('hex')};
}

// Hitung ulang dari sandi login dan salt tersimpan, lalu bandingkan dengan hasil yang tersimpan.
export async function matchesPassword(password,row) {
  const legacy=row && !row.hash.startsWith('s2:');
  const candidate=await derive(password,row?.salt ?? dummySalt,32,legacy?{}:passwordOptions);
  const expected=row ? Buffer.from(legacy?row.hash:row.hash.slice(3),'hex') : dummyHash;
  return candidate.length===expected.length && timingSafeEqual(candidate,expected) && !!row;
}

// Reserve attempts before the credentials transaction so a rejected login still counts.
// Batasi frekuensi percobaan. Permintaan dari satu IP dan percobaan untuk satu akun dihitung terpisah.
export async function limitAuth(pool,action,ip,username,reply) {
  const login=action==='login';
  const signup=action==='register' || action==='register-partner';
  const sending=action==='signup-code';
  const keys=[[signup?'signup-ip':action+'-ip',ip,signup?15:sending?10:120]];
  if((signup||sending)&&typeof username==='string'&&username.trim().length<=254)
    keys.push([sending?'signup-send':'signup-verify',username.trim().toLowerCase(),sending?3:5]);
  if (login && typeof username==='string' && username.length<=254)
    keys.push(['login-account',username.trim().toLowerCase(),15]);
  await pool.query('DELETE FROM auth_limits WHERE expires_at<=now()');
  for (const [scope,value,limit] of keys) {
    const key=createHash('sha256').update(scope+'|'+value).digest('hex');
    const result=await pool.query(`
      INSERT INTO auth_limits(bucket,attempts,expires_at) VALUES($1,1,now()+interval '15 minutes')
      ON CONFLICT(bucket) DO UPDATE SET attempts=auth_limits.attempts+1
      WHERE auth_limits.attempts<$2 RETURNING expires_at::text AS expiry
    `,[key,limit]);
    // Jika kuota habis, hentikan permintaan sebelum proses autentikasi berlanjut.
    if (!result.rowCount) {
      reply.header('Retry-After','900');
      fail(429,'Terlalu banyak percobaan. Coba kembali dalam 15 menit.');
    }
    if (scope==='login-account') return {key,expiry:result.rows[0].expiry};
  }
}
