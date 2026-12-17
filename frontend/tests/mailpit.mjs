import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';
import staticFiles from '@fastify/static';
import {testDatabase} from '../../backend/test-database.mjs';
import {createApi} from '../../backend/api.mjs';
import {gateway} from './sandbox.mjs';

Object.assign(process.env,{SMTP_URL:'smtp://127.0.0.1:1025',MAIL_FROM:'JINJA Test <noreply@jinja.test>',NODE_ENV:'test'});
// Baca kotak masuk Mailpit lokal untuk memeriksa email pemulihan tanpa mengirim ke alamat sungguhan.
const inbox='http://127.0.0.1:8025/api/v1';
const username='uji_'+randomUUID().slice(0,8),email=username+'@example.test';
const password='Awal1234',replacement='Baru1234';
const db=await testDatabase({demo:false});
const app=createApi({pool:db.connect(),gateway});
let browser;
async function message(subject){
  for(let i=0;i<30;i++){
    const found=await (await fetch(inbox+'/search?query='+encodeURIComponent('to:'+email))).json();
    const mail=found.messages.find(m=>m.Subject===subject && m.To.some(r=>r.Address===email));
    if(mail)return (await (await fetch(inbox+'/message/'+mail.ID)).json()).Text;
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  throw new Error('Pesan uji belum diterima Mailpit.');
}
try{
  await app.register(staticFiles,{root:fileURLToPath(new URL('../dist/',import.meta.url))});
  const url=await app.listen({host:'127.0.0.1',port:0});
  process.env.PUBLIC_ORIGIN=url;
  browser=await chromium.launch({channel:process.env.JINJA_BROWSER||'chrome',executablePath:process.env.JINJA_BROWSER_PATH});
  const page=await browser.newPage();
  await page.goto(url+'/#daftar');
  await page.getByLabel('Nama lengkap').fill('Uji Mailpit');
  await page.getByLabel('Nama pengguna',{exact:true}).fill(username);
  await page.getByLabel(/^Email\b/).fill(email);
  await page.locator('#account-password').fill(password);
  await page.getByRole('button',{name:'Kirim kode verifikasi'}).click();
  await page.getByLabel('Kode verifikasi',{exact:true}).fill((await message('Kode pendaftaran JINJA Laundry')).match(/\d{8}/)[0]);
  await page.getByRole('button',{name:'Verifikasi dan daftar'}).click();
  await page.waitForURL('**/#pesanan');
  await page.getByRole('link',{name:'Profil',exact:true}).click();
  await page.getByText(email,{exact:true}).waitFor();
  await page.getByRole('main').getByRole('link',{name:'Pengaturan akun'}).click();
  await page.getByRole('main').getByRole('link',{name:'Ganti kata sandi'}).waitFor();
  assert.equal(await page.locator('.account-settings input[type=email]').count(),0);
  assert.equal(await page.locator('.account-settings a[href*="8025"]').count(),0);
  for(const action of ['request-email','verify-email']){
    const response=await page.request.post(url+'/api/'+action,{data:{}});
    assert.equal(response.status(),409);
  }
  await page.getByLabel('Keluar dari akun').click();
  await page.getByLabel('Keluar dari akun').waitFor({state:'hidden'});
  async function login(identifier,secret){
    await page.goto(url+'/#masuk');
    await page.getByLabel('Nama pengguna atau email').fill(identifier);
    await page.locator('#account-password').fill(secret);
    await page.getByRole('form',{name:'Formulir masuk'}).getByRole('button',{name:'Masuk',exact:true}).click();
    await page.getByLabel('Keluar dari akun').waitFor();
  }
  await login(email.toUpperCase(),password);
  await page.getByLabel('Keluar dari akun').click();
  await page.getByLabel('Keluar dari akun').waitFor({state:'hidden'});
  await page.goto(url+'/#pulihkan-akun');
  await page.getByLabel(/^Email\b/).fill(email);
  await page.getByRole('button',{name:'Kirim tautan pemulihan'}).click();
  const recovery=await message('Atur ulang kata sandi JINJA Laundry');
  const link=recovery.match(/https?:\/\/\S+\/\#pulihkan-akun\/[0-9a-f]{64}/)[0];
  assert.equal(new URL(link).origin,url);
  await page.goto(link);
  await page.getByLabel('Kata sandi baru (minimal 8 karakter)',{exact:true}).fill(replacement);
  await page.getByLabel('Ulangi kata sandi baru').fill(replacement);
  await page.getByRole('button',{name:'Simpan kata sandi'}).click();
  await page.getByRole('form',{name:'Formulir masuk'}).waitFor();
  const replay=await page.request.post(url+'/api/reset-password',{data:{code:link.split('/').pop(),newPassword:password}});
  assert.equal(replay.status(),403);
  await login(username,replacement);
  console.log('PASS: registrasi, Mailpit, verifikasi, login email, reset sekali pakai dan login username.');
}finally{await browser?.close();await app.close();await db.close()}
