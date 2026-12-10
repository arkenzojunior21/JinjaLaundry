import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const url=process.env.JINJA_TEST_URL;
const browser=await chromium.launch({channel:process.env.JINJA_BROWSER || 'chrome',executablePath:process.env.JINJA_BROWSER_PATH});
try {
  const page=await browser.newPage();
  await page.goto(new URL('#daftar',url).href);
  const form=page.getByRole('form',{name:'Formulir pendaftaran'});
  await form.getByLabel('Nama lengkap').fill('Ayu Uji');
  await form.getByLabel('Nama pengguna').fill('ayu_baru');
  await form.locator('#account-password').fill('Kata sandi pendaftaran Ayu');
  await form.getByRole('button',{name:'Daftar',exact:true}).click();
  await page.getByLabel('Keluar dari akun').waitFor();
  await page.getByRole('link',{name:'Ganti kata sandi'}).click();
  await page.getByRole('link',{name:'Gunakan kode pemulihan'}).click();
  await page.getByLabel('Kode pemulihan',{exact:true}).waitFor();
  await page.getByRole('link',{name:'Saya ingat kata sandi lama'}).click();
  await page.getByLabel('Kata sandi saat ini').fill('Kata sandi pendaftaran Ayu');
  await page.getByLabel('Kata sandi baru').fill('Frasa pengganti pengguna Ayu');
  await page.getByRole('button',{name:'Simpan kata sandi'}).click();
  const login=page.getByRole('form',{name:'Formulir masuk'});
  await login.waitFor();
  assert.equal(await login.getByText('Coba akun demo').count(),0);
  await login.getByLabel('Nama pengguna').fill('ayu_baru');
  await login.locator('#account-password').fill('Frasa pengganti pengguna Ayu');
  await login.getByRole('button',{name:'Masuk',exact:true}).click();
  await page.getByLabel('Keluar dari akun').click();
  await page.getByRole('button',{name:'Masuk',exact:true}).first().waitFor();
  assert.equal((await (await page.request.get(new URL('/api/me',url).href)).json()).user,null);
  console.log('PASS: registrasi tanpa data demo, ganti kata sandi, login ulang dan logout.');
} finally {await browser.close()}
