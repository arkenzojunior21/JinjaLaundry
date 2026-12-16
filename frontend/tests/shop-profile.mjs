import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const url=process.env.JINJA_TEST_URL;
if(!url)throw new Error('Set JINJA_TEST_URL to a demo server');
const browser=await chromium.launch({channel:process.env.JINJA_BROWSER||'chrome',executablePath:process.env.JINJA_BROWSER_PATH});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 page.setDefaultTimeout(7000);
 await page.addInitScript(()=>{
   Object.defineProperty(navigator,'share',{value:undefined});
   Object.defineProperty(navigator,'clipboard',{value:undefined});
 });
 await page.goto(url+'?test=1#toko-jinja');
 const title=await page.title();
 const card=page.locator('.shopcard').first();
 const name=await card.locator('h3').innerText();
 await card.click();
 const profile=page.locator('.shop-profile');
 await profile.waitFor();
 await page.waitForFunction(name=>document.title.includes(name),name);
 await profile.getByRole('button',{name:'Bagikan toko'}).click();
 const link=await profile.getByLabel('Salin tautan toko').inputValue();
 assert.equal(link,await page.evaluate(()=>location.origin+location.pathname+location.hash));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await profile.getByRole('button',{name:'Favorit'}).click();
 await page.locator('.booking-back').click();
 await page.locator('.save-shop[aria-pressed=true]').waitFor();
 assert.equal(await page.title(),title);
 console.log('PASS: shop title, private share link, favorite, mobile width');
}finally{await browser.close()}
