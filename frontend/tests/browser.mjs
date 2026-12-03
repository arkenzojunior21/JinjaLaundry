// Use a disposable local instance because this scenario changes its demo data.
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
const url=process.env.JINJA_TEST_URL;
if(!url)throw new Error('Set JINJA_TEST_URL to an isolated demo server');
const browser=await chromium.launch({channel:process.env.JINJA_BROWSER || 'chrome'});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('response',async response=>{if(response.url().includes('/api/') && response.status()>=400) console.error(response.status(),response.url(),await response.text())});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('.shopcard').first().waitFor();
 assert.equal(await page.locator('.shopcard').count(),8);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByLabel('Cari nama toko atau area').fill('zzzz');
 await page.getByText('Toko belum ditemukan').waitFor();
 await page.getByRole('button',{name:'Tampilkan semua toko'}).click();
 await page.getByRole('button',{name:'Peta',exact:true}).click();
 await page.locator('.shop-map-marker').first().waitFor();
 assert.equal(await page.locator('.shop-map-marker').count(),8);
 await page.locator('.shop-map-marker').first().click();
 await page.locator('.mapcard').click();
 await page.locator('.shop-booking').waitFor();
 await page.getByLabel('Jumlah Cuci lipat').fill('1');
 await page.getByRole('button',{name:'Lanjut ke identitas'}).click();
 async function confirmLogin(account){
 const dlg=page.locator('.auth-page form');
 await dlg.waitFor();
 if (!await dlg.getByRole('combobox').isVisible()) await dlg.locator('details summary').click();
 await dlg.getByRole('combobox').selectOption(account);
 await dlg.getByRole('button',{name:'Masuk',exact:true}).click();
 await dlg.waitFor({state:'hidden'});
 }
 await confirmLogin('pelanggan');
 await page.getByRole('button',{name:'Lanjut ke identitas'}).click();
 await page.getByLabel('Nomor telepon').fill('081234567890');
 await page.getByRole('button',{name:'Periksa pesanan'}).click();
 await page.getByRole('button',{name:'Konfirmasi reservasi'}).click();
 await page.getByRole('button',{name:'QRIS',exact:true}).click();
 await page.getByRole('button',{name:'Simulasikan pembayaran'}).click();
 await page.getByRole('heading',{name:'Nota pesanan'}).waitFor();
 await page.getByText('Toko sedang memeriksa transfermu').waitFor();
 const receiptUrl=page.url();
 await page.getByText('Menunggu konfirmasi',{exact:true}).first().waitFor();
 await page.getByLabel('Keluar dari akun').click();
 async function login(account){
 await page.getByRole('button',{name:'Masuk',exact:true}).click();
 await confirmLogin(account);
 }
 await login('mitra1');
 await page.getByRole('button',{name:'Periksa transfer (1)',exact:true}).click();
 await page.getByText(/Transfer dilaporkan/).waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Verifikasi dana masuk'}).click();
 await page.getByText('Semua transfer sudah diperiksa').waitFor();
 await page.getByRole('button',{name:'Toko saya',exact:true}).click();
 await page.locator('input[type=file]').setInputFiles('frontend/public/images/shop-8.webp');
 await page.getByRole('button',{name:'Simpan foto'}).click();
 await page.getByText('Foto sampul toko sudah diperbarui.').waitFor();
 await page.getByLabel('Keluar dari akun').click();
 await page.locator('.shopcard img').first().waitFor();
 const updated=await page.locator('.shopcard img').first().getAttribute('src');
 assert.notEqual(updated,'/images/shop-1.webp');
 await page.getByRole('button',{name:'Peta',exact:true}).click();
 await page.locator('.shop-map-marker').first().click();
 assert.equal(await page.locator('.mapcard img').getAttribute('src'),updated);
 await page.locator('.mapcard').click();
 await page.locator('.shop-booking').waitFor();
 assert.equal(await page.locator('.booking-photo').getAttribute('src'),updated);
 await login('pelanggan');
 await page.goto(receiptUrl);
 await page.getByText(/Pembayaran Rp.*sudah terverifikasi/).waitFor();
 await page.getByLabel('Keluar dari akun').click();
 await login('admin');
 await page.getByRole('heading',{name:'Mitra laundry',exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS: directory, map, checkout, customer history, partner photo, admin on mobile.');
}finally{await browser.close()}
