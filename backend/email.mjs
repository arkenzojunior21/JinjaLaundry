import nodemailer from 'nodemailer';
import {randomBytes,createHash} from 'node:crypto';
import {fail,cleanText} from './domain.mjs';
const digest=value=>createHash('sha256').update(value).digest('hex');
export const emailEnabled=()=>!!(process.env.SMTP_URL&&process.env.MAIL_FROM);

export async function accountEmail(client,user,action,body,verifyPassword){
  if(!emailEnabled())fail(503,'Email operasional belum diaktifkan.');
  const transport=nodemailer.createTransport(process.env.SMTP_URL,{disableFileAccess:true,disableUrlAccess:true});
  const send=(to,subject,code)=>transport.sendMail({from:process.env.MAIL_FROM,to,subject,text:subject+' JINJA Laundry. Kode berlaku 15 menit.\n\n'+code});
  if(action==='request-recovery'){
    const username=cleanText(body.username,'nama pengguna',80).toLowerCase();
    const {rows}=await client.query('SELECT id,verified_email FROM accounts WHERE username=$1 AND NOT suspended FOR UPDATE',[username]);
    if(rows[0]?.verified_email){
      const code=randomBytes(32).toString('hex');
      const result=await client.query(`INSERT INTO password_resets(account_id,digest,expires_at) VALUES($1,$2,now()+interval '15 minutes')
        ON CONFLICT(account_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at
        WHERE password_resets.expires_at<now() RETURNING account_id`,[rows[0].id,digest(code)]);
      if(result.rowCount)await send(rows[0].verified_email,'Pemulihan akun',code);
    }
    return {ok:true};
  }
  if(!user)fail(401,'Silakan masuk.');
  const {rows:[row]}=await client.query('SELECT * FROM accounts WHERE id=$1 FOR UPDATE',[user.id]);
  if(action==='verify-email'){
    if(typeof body.code!=='string'||!/^[a-f0-9]{32}$/.test(body.code))fail(422,'Kode verifikasi tidak valid.');
    const result=await client.query('DELETE FROM email_challenges WHERE account_id=$1 AND digest=$2 AND expires_at>now() RETURNING email',[user.id,digest(body.code)]);
    if(!result.rowCount)fail(403,'Kode keliru atau kedaluwarsa.');
    await client.query('UPDATE accounts SET verified_email=$1 WHERE id=$2',[result.rows[0].email,user.id]);
    await client.query('DELETE FROM password_resets WHERE account_id=$1',[user.id]);
    return {ok:true};
  }
  const email=cleanText(body.email,'email',254).toLowerCase();
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(email))fail(422,'Periksa alamat email.');
  if(typeof body.currentPassword!=='string'||body.currentPassword.length>200||!await verifyPassword(body.currentPassword,row))fail(403,'Konfirmasi kata sandi keliru.');
  const code=randomBytes(16).toString('hex');
  await client.query(`INSERT INTO email_challenges VALUES($1,$2,$3,now()+interval '15 minutes')
    ON CONFLICT(account_id) DO UPDATE SET email=excluded.email,digest=excluded.digest,expires_at=excluded.expires_at`,[user.id,email,digest(code)]);
  await send(email,'Verifikasi alamat email',code);
  return {ok:true};
}
