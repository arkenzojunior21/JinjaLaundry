import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {passwordFields} from './auth.mjs';
import {snapshotCommission} from './commission.mjs';
import {makeOrder} from './domain.mjs';
import {connect,transaction} from './postgres.mjs';

const host=new URL(process.env.DATABASE_URL).hostname;
if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1','[::1]'].includes(host))throw Error('Gunakan database lokal.');
const profiles=[
  ['nadia','Nadia Putri','Baju',3],
  ['raka','Raka Wijaya','Celana',2],
  ['sinta','Sinta Dewi','Tas',1]
];
const pool=connect();
try{
  const added=await transaction(pool,async db=>{
    await db.query('SELECT pg_advisory_xact_lock(78325419)');
    const shops=await db.query("SELECT doc FROM shops WHERE lower(doc->>'name')='smekda laundry' AND doc->>'active'='true'");
    if(shops.rowCount!==1)throw Error('Diperlukan satu Smekda Laundry aktif.');
    const shop=shops.rows[0].doc;
    let count=0;
    for(const [slug,name,garment,quantity] of profiles){
      const id='local-demo-smekda-'+slug;
      const key=id+'-pesanan';
      if((await db.query('SELECT 1 FROM orders WHERE customer_id=$1 AND request_id=$2',[id,key])).rowCount)continue;
      const service=shop.services.find(service=>service.name===garment && service.available);
      if(!service)throw Error('Layanan belum tersedia: '+garment);
      const {salt,hash}=await passwordFields(randomBytes(32).toString('hex'));
      await db.query("INSERT INTO accounts(id,username,name,role,salt,hash) VALUES($1,$2,$3,'customer',$4,$5)",[id,'demo_smekda_'+slug,name,salt,hash]);
      const bytes=await readFile(new URL('../frontend/public/images/demo-profile-'+slug+'.webp',import.meta.url));
      await db.query('INSERT INTO account_profiles(account_id,photo) VALUES($1,$2)',[id,'data:image/webp;base64,'+bytes.toString('base64')]);
      const order=makeOrder({id,name},shop,{items:[{serviceId:service.id,quantity}]});
      order.prepaid=true;
      order.status='Menunggu pembayaran';
      await snapshotCommission(db,order);
      await db.query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES($1,$2,$3,$4,$5)',[order.id,shop.id,id,key,order]);
      await db.query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',[order.id,name,'Pesanan demo dibuat · '+order.status]);
      count++;
    }
    return count;
  });
  console.log(added+' pesanan demo Smekda ditambahkan.');
}finally{await pool.end()}
