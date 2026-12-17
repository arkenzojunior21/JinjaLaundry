import nodemailer from 'nodemailer';
import {randomBytes,randomInt,createHash} from 'node:crypto';
import {fail,cleanText} from './domain.mjs';
// Pakai sidik token saat perlu mencocokkan kode tanpa menyimpan nilainya secara langsung.
const digest=value=>createHash('sha256').update(value).digest('hex');
const production=()=>process.env.NODE_ENV==='production';
export const emailEnabled=()=>!!(process.env.MAIL_FROM && (production()
  ? process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET && process.env.GMAIL_REFRESH_TOKEN
  : process.env.SMTP_URL));

async function send(to,subject,text,html){
  const message={from:process.env.MAIL_FROM,to,subject,text,html,disableFileAccess:true,disableUrlAccess:true};
  if(!production())return nodemailer.createTransport(process.env.SMTP_URL).sendMail(message);

  // Railway Trial hanya mengizinkan pengiriman melalui HTTPS. Buat MIME tanpa koneksi SMTP.
  const {message:bytes}=await nodemailer.createTransport({streamTransport:true,buffer:true,newline:'windows'}).sendMail(message);
  const signal=AbortSignal.timeout(15000);
  try{
    const token=await fetch('https://oauth2.googleapis.com/token',{
      method:'POST',signal,redirect:'error',
      body:new URLSearchParams({grant_type:'refresh_token',client_id:process.env.GMAIL_CLIENT_ID,
        client_secret:process.env.GMAIL_CLIENT_SECRET,refresh_token:process.env.GMAIL_REFRESH_TOKEN})
    });
    if(!token.ok)throw new Error();
    const {access_token}=await token.json();
    if(!access_token)throw new Error();
    const response=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
      method:'POST',signal,redirect:'error',
      headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},
      body:JSON.stringify({raw:bytes.toString('base64url')})
    });
    if(!response.ok)throw new Error();
  }catch{
    fail(503,'Email belum dapat dikirim. Silakan coba lagi nanti.');
  }
}

export function normalizeEmail(value){
  const email=cleanText(value,'email',254).toLowerCase();
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(email))fail(422,'Periksa alamat email.');
  return email;
}
export async function signupEmail(client,email,code,issue=false){
  if((await client.query('SELECT 1 FROM accounts WHERE lower(primary_email)=$1 OR lower(verified_email)=$1',[email])).rowCount)
    fail(409,'Email sudah digunakan.');
  if(issue){
    if(!emailEnabled())fail(409,'Pendaftaran belum tersedia karena layanan email belum aktif.');
    await client.query('DELETE FROM signup_codes WHERE expires_at<=now()');
    const otp=String(randomInt(100000000)).padStart(8,'0');
    const result=await client.query(`INSERT INTO signup_codes VALUES ($1,$2,now()+interval '10 minutes')
      ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at
      WHERE signup_codes.expires_at<=now()+interval '9 minutes'`,[email,digest(email+'|'+otp)]);
    if(!result.rowCount)fail(429,'Tunggu satu menit sebelum meminta kode baru.');
    await send(email,'Kode pendaftaran JINJA Laundry',
      'Kode pendaftaran Anda: '+otp+'\nBerlaku 10 menit. Jangan bagikan kode ini. Abaikan pesan jika Anda tidak mendaftar.');
    return {ok:true};
  }
  if(typeof code!=='string'||!/^\d{8}$/.test(code))fail(422,'Masukkan 8 digit kode dari email Anda.');
  // Konsumsi kode dan pembuatan akun berada dalam satu transaksi.
  const result=await client.query('DELETE FROM signup_codes WHERE email=$1 AND digest=$2 AND expires_at>now()',
    [email,digest(email+'|'+code)]);
  if(!result.rowCount)fail(403,'Kode salah atau kedaluwarsa. Gunakan kode terbaru dari email Anda.');
}

export async function accountEmail(client,user,action,body,verifyPassword){
  if(!emailEnabled())fail(503,'Email operasional belum diaktifkan.');
  // Nama aksi membedakan permintaan pengiriman email dan pemeriksaan kode yang sudah diterima.
  if(action==='request-recovery'){
    const identifier=cleanText(body.email??body.username,'email',254).toLowerCase();
    const {rows}=await client.query('SELECT id,primary_email FROM accounts WHERE (lower(primary_email)=$1 OR username=$1) AND NOT suspended FOR UPDATE',[identifier]);
    if(rows[0]?.primary_email){
      const code=randomBytes(32).toString('hex');
      const result=await client.query(`INSERT INTO password_resets(account_id,digest,expires_at) VALUES($1,$2,now()+interval '15 minutes')
        ON CONFLICT(account_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at
        WHERE password_resets.expires_at<now()+interval '14 minutes' RETURNING account_id`,[rows[0].id,digest(code)]);
      if(result.rowCount){
        const origin=process.env.PUBLIC_ORIGIN||process.env.MAIL_WEB_ORIGIN;
        if(!origin)fail(503,'Siapkan origin web untuk tautan pemulihan.');
        const target=new URL(origin);
        if(target.origin!==origin || (target.protocol!=='https:' && !(process.env.NODE_ENV!=='production' && target.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(target.hostname))))fail(503,'Origin web pemulihan tidak valid.');
        const link=target.origin+'/#pulihkan-akun/'+code;
        await send(rows[0].primary_email,'Atur ulang kata sandi JINJA Laundry','Buka tautan ini dalam 15 menit untuk memilih kata sandi baru.\n'+link,
          '<p>Tautan berlaku 15 menit.</p><p><a href="'+link+'">Atur ulang kata sandi</a></p>');
      }
    }
    return {ok:true};
  }
  if(!user)fail(401,'Silakan masuk.');
  const {rows:[row]}=await client.query('SELECT * FROM accounts WHERE id=$1 FOR UPDATE',[user.id]);
  if(row.primary_email)fail(409,'Email sudah terdaftar di akun ini.');
  if(action==='verify-email'){
    if(typeof body.code!=='string'||!/^[a-f0-9]{32}$/.test(body.code))fail(422,'Kode verifikasi tidak valid.');
    const result=await client.query('DELETE FROM email_challenges WHERE account_id=$1 AND digest=$2 AND expires_at>now() RETURNING email',[user.id,digest(body.code)]);
    if(!result.rowCount)fail(403,'Kode keliru atau kedaluwarsa.');
    try{await client.query('UPDATE accounts SET primary_email=$1,verified_email=$1 WHERE id=$2',[result.rows[0].email,user.id])}
    catch(error){if(['accounts_primary_email_unique','accounts_verified_email_unique'].includes(error.constraint))fail(409,'Email sudah terhubung ke akun lain.');throw error}
    await client.query('DELETE FROM password_resets WHERE account_id=$1',[user.id]);
    return {ok:true};
  }
  const email=normalizeEmail(body.email);
  if(typeof body.currentPassword!=='string'||body.currentPassword.length>200||!await verifyPassword(body.currentPassword,row))fail(403,'Konfirmasi kata sandi keliru.');
  const code=randomBytes(16).toString('hex');
  await client.query(`INSERT INTO email_challenges VALUES($1,$2,$3,now()+interval '15 minutes')
    ON CONFLICT(account_id) DO UPDATE SET email=excluded.email,digest=excluded.digest,expires_at=excluded.expires_at`,[user.id,email,digest(code)]);
  await send(email,'Verifikasi alamat email JINJA Laundry','Masukkan kode ini di Profil saya dalam 15 menit:\n'+code);
  return {ok:true};
}
