import {completeCatalog} from './catalog.mjs';
import {randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {passwordFields} from './auth.mjs';
import {connect,transaction} from './postgres.mjs';
import {recordReviewVisit} from './demo-reviews.mjs';

// Daftar mitra menentukan toko yang menerima ulasan latihan.
const partners=[
  ['nina_wijaya','Nina Wijaya','Laundry Bu Nina','Tegalsari',-7.2733,112.7369,6500,2],
  ['arif_hidayat','Arif Hidayat','Laundry Pak Arif','Sukolilo',-7.2913,112.7884,7500,4],
  ['ratih_utami','Ratih Utami','Laundry Ratih','Genteng',-7.2552,112.7449,8000,6],
];
const customers=[['alvinol','Alvinol'],['dinda_putri','Dinda Putri'],['reza_pratama','Reza Pratama'],['maya_sari','Maya Sari']];
const visits=[
  ['alvinol','laundry_bu_ani',5,'Kemeja sudah rapi saat saya ambil.'],
  ['maya_sari','laundry_bu_ani',4,'Hasilnya bersih, sempat antre saat mengambil.'],
  ['reza_pratama','laundry_pak_budi',4,'Selesai sesuai perkiraan toko.'],
  ['dinda_putri','sari_laundry',5,'Lipatan bajunya rapi dan mudah disimpan.'],
  ['alvinol','nina_wijaya',4,'Pesanan selesai sesuai jadwal.'],
  ['maya_sari','arif_hidayat',4,'Bajunya bersih, wanginya sedikit kuat buat saya.'],
  ['reza_pratama','arif_hidayat',5,'Kemeja kerja saya sudah siap dipakai.'],
  ['dinda_putri','ratih_utami',5,'Mudah mengambil cucian sepulang kerja.'],
  ['alvinol','ratih_utami',null,''],
  ['reza_pratama','nina_wijaya',null,''],
  ['dinda_putri','nina_wijaya',4,'Baju sudah dilipat per jenis, jadi cepat masuk lemari.'],
  ['maya_sari','ratih_utami',5,'Saya ambil menjelang tutup dan pesanan sudah dikemas.'],
  ['alvinol','arif_hidayat',4,'Berat akhir sesuai nota. Saya suka lipatannya yang rapi.'],
  ['reza_pratama','ratih_utami',5,'Catatan untuk memisahkan pakaian putih diikuti.'],
];
const dbUrl=new URL(process.env.DATABASE_URL);
if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1','[::1]'].includes(dbUrl.hostname))
  throw Error('Gunakan database demo lokal.');
const file=new URL('../.local/akun-demo-rating.json',import.meta.url);
await mkdir(new URL('.',file),{recursive:true});
const credentials=Object.fromEntries([...partners,...customers].map(([login])=>[login,randomBytes(16).toString('base64url')]));
try{await writeFile(file,JSON.stringify(credentials,null,2),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
const passwords=JSON.parse(await readFile(file,'utf8'));
const pool=connect();
try{await transaction(pool,async db=>{
  await db.query('SELECT pg_advisory_xact_lock(78325418)');
  async function account(login,name,role,shopId=null){
    const id='local-demo-'+login;
    const old=(await db.query('SELECT id,role,shop_id FROM accounts WHERE username=$1',[login])).rows[0];
    if(old){
      if(old.id!==id||old.role!==role||old.shop_id!==shopId)throw Error('Nama pengguna sudah digunakan: '+login);
      return;
    }
    // Gunakan fungsi hash akun aplikasi agar data latihan mengikuti mekanisme login biasa.
    const {salt,hash}=await passwordFields(passwords[login]);
    await db.query('INSERT INTO accounts(id,username,name,role,shop_id,salt,hash) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,login,name,role,shopId,salt,hash]);
  }
  for(const [login,owner,name,area,lat,lng,price,photo] of partners){
    const id='demo-toko-'+login;
    const services=completeCatalog([{id:id+'-lipat',name:'Cuci lipat',price,unit:'kg',eta:'2 hari',available:true},
      {id:id+'-setrika',name:'Cuci setrika',price:price+2500,unit:'kg',eta:'3 hari',available:true}], true);
    const shop={id,name,area,lat,lng,hours:'08.00–18.00',address:area+', Surabaya',photo:'/images/shop-'+photo+'.webp',active:true,services};
    await db.query('INSERT INTO shops(id,doc) VALUES($1,$2) ON CONFLICT(id) DO NOTHING',[id,shop]);
    await account(login,owner,'partner',id);
  }
  for(const [login,name] of customers)await account(login,name,'customer');
  for(const [index,[login,partner,rating,comment]] of visits.entries()){
    const key='local-demo-visit-'+login+'-'+partner,username='local-demo-'+login;
    if((await db.query('SELECT 1 FROM orders WHERE customer_id=$1 AND request_id=$2',[username,key])).rowCount)continue;
    const shop=(await db.query("SELECT s.doc FROM shops s JOIN accounts a ON a.shop_id=s.id WHERE a.username=$1 AND a.role='partner'",[partner])).rows[0]?.doc;
    if(!shop)throw Error('Akun toko tidak ditemukan: '+partner);
    const service=shop.services.find(s=>s.available&&s.unit==='kg');
    await recordReviewVisit(db,{shop,username,name:customers.find(c=>c[0]===login)[1],key,serviceId:service.id,quantity:2,rating,comment,start:Date.now()-(visits.length-index+4)*86400000});
  }
});console.log('Data akun, pesanan selesai dan ulasan demo lokal siap.')}finally{await pool.end()}
