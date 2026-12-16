import {connect,transaction} from './postgres.mjs';
import {recordReviewVisit} from './demo-reviews.mjs';

// This script only populates a local development database with explicitly marked demo reviews.
const dbUrl=new URL(process.env.DATABASE_URL);
if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1','[::1]'].includes(dbUrl.hostname))
  throw Error('Gunakan database demo lokal.');

const customers=[['local-demo-alvinol','Alvinol'],['local-demo-dinda_putri','Dinda Putri'],
  ['local-demo-reza_pratama','Reza Pratama'],['local-demo-maya_sari','Maya Sari']];
const comments=['Cucian bersih dan dikemas rapi.','Pesanan selesai sesuai perkiraan.','Pelayanannya ramah dan prosesnya mudah.'];
const pool=connect();
try{
  const result=await transaction(pool,async db=>{
    await db.query('SELECT pg_advisory_xact_lock(78325418)');
    const accounts=await db.query('SELECT id FROM accounts WHERE id=ANY($1::text[]) AND role=$2',[customers.map(([id])=>id),'customer']);
    if(accounts.rowCount!==customers.length)throw Error('Akun demo lokal belum lengkap; siapkan data demo lokal terlebih dahulu.');
    const shops=(await db.query("SELECT id,doc FROM shops WHERE doc->>'active'='true' ORDER BY id")).rows;
    let added=0;
    for(const {id,doc:shop} of shops){
      const available=shop.services.filter(service=>service.available);
      const garments=available.filter(service=>['Baju','Celana','Sepatu','Tas','Handuk','Selimut'].includes(service.name));
      const choices=garments.length?garments:available;
      if(!choices.length)throw Error('Toko tidak memiliki layanan aktif: '+shop.name);
      const count=Number((await db.query('SELECT count(*) FROM order_reviews r JOIN orders o ON o.id=r.order_id WHERE o.shop_id=$1 AND r.demo=true',[id])).rows[0].count);
      for(let n=count;n<3;n++){
        const [username,name]=customers[n%customers.length];
        const key='local-demo-partner-review-'+id+'-'+n;
        if((await db.query('SELECT 1 FROM orders WHERE customer_id=$1 AND request_id=$2',[username,key])).rowCount)continue;
        const service=choices[n%choices.length];
        await recordReviewVisit(db,{shop,username,name,key,serviceId:service.id,quantity:service.unit==='kg'?2:1,rating:n===1?4:5,comment:comments[n],start:Date.now()-(n+5)*86400000});
        added++;
      }
    }
    return {shops:shops.length,added};
  });
  console.log(`${result.added} pesanan dan ulasan demo ditambahkan untuk ${result.shops} mitra aktif.`);
}finally{await pool.end()}
