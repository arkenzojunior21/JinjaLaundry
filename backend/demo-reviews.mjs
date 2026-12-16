import {snapshotCommission} from './commission.mjs';
import {passwordFields} from './auth.mjs';
import {DEMO_PASSWORD} from './demo-fixtures.mjs';
import {makeOrder,changeOrder} from './domain.mjs';
import {transaction} from './postgres.mjs';

// Oldest visit first. A customer can review different shops, or return to the same shop.
// Setiap kunjungan contoh menghubungkan pelanggan, layanan, dan penilaian pada toko.
const visits=[
  ['Alvino',1,'lipat',3,5,'Kaos yang biasanya langsung kusut di tas kali ini masih rapi pas sampai kos. Mantap.'],
  ['Risky',2,'setrika',2,4,'Kerah kemejanya rapi banget. Pas ambil habis kerja sempat antre sebentar.'],
  ['Amir',3,'selimut',1,5,'Selimut tebalnya kering sampai ke dalam. Malamnya langsung bisa dipakai lagi.'],
  ['Neil',4,'lipat',2.5,4,'Lipatan bajunya pas sama ukuran laci kosku. Wanginya agak kuat buatku, lain kali mau minta yang lebih tipis.'],
  ['Satya',5,'setrika',3,5,'Kemeja buat presentasi tinggal pakai. Bagian lengannya juga mulus, senang banget.'],
  ['Bangil',6,'selimut',2,4,'Dua selimut beres sesuai jadwal. Bungkusnya agak besar buat dibawa naik motor, untung bawa tali.'],
  ['Delon',7,'lipat',4,5,'Biasanya kaus kaki suka nyelip. Kali ini semua pasangannya ketemu pas kubongkar di rumah.'],
  ['Firman',8,'setrika',2,5,'Celana kantorku disetrika sesuai pesanan, garis depannya pas. Besok pagi bisa santai dikit.'],
  ['Daksa',1,'selimut',1,5,'Selimutnya empuk lagi. Enak juga lihat ongkirnya dari awal, jadi sudah tahu totalnya.'],
  ['Risky',5,'lipat',3.5,5,'Cobain toko dekat kantor. Pulang kerja tinggal mampir, cucian sudah siap diambil.'],
  ['Neil',4,'setrika',2,5,'Balik lagi bawa kemeja. Kali ini minta pewanginya tipis aja, hasilnya pas.'],
  ['Alvino',2,'selimut',1,4,'Baru pertama bawa selimut ke sini. Hasilnya bersih, cuma pas ambil aku mesti nunggu sebentar.'],
];

export async function seedReviewVisits(pool){
  return transaction(pool,async db=>{
    await db.query('SELECT pg_advisory_xact_lock(78325418)');
    const names=[...new Set(visits.map(([name])=>name))];
    for(const name of names){
      const username=name.toLowerCase();
      const prior=(await db.query('SELECT id,name,role FROM accounts WHERE username=$1',[username])).rows[0];
      if(prior){
        if(prior.id!==username||prior.name!==name||prior.role!=='customer')throw Error('Nama akun demo sudah dipakai: '+username);
        continue;
      }
      const {salt,hash}=await passwordFields(DEMO_PASSWORD);
      await db.query("INSERT INTO accounts(id,username,name,role,salt,hash) VALUES($1,$1,$2,'customer',$3,$4)",[username,name,salt,hash]);
    }
    let added=0;
    for(const [index,[name,store,service,quantity,rating,comment]] of visits.entries()){
      const username=name.toLowerCase(),shopId=String(store),key='review-visit-'+(index+1);
      if((await db.query('SELECT 1 FROM orders WHERE customer_id=$1 AND request_id=$2',[username,key])).rowCount)continue;
      const shop=(await db.query('SELECT doc FROM shops WHERE id=$1',[shopId])).rows[0]?.doc;
      if(!shop)throw Error('Toko demo tidak ditemukan: '+shopId);
      await recordReviewVisit(db,{shop,username,name,key,serviceId:shop.id+'-'+service,quantity,rating,comment,
        start:Date.now()-(visits.length-index+4)*86400000,pickup:name==='Daksa'});
      added++;
    }
    return added;
  });
}

export async function recordReviewVisit(db,{shop,username,name,key,serviceId,quantity,rating,comment,start,pickup=false}){
  const user={id:username,name,role:'customer'}, partner={shopId:shop.id,role:'partner'};
  const at=hours=>new Date(start+hours*3600000).toISOString();
  const order=makeOrder(user,shop,{items:[{serviceId,quantity}],...(pickup?{method:'pickup',area:shop.area,address:'Alamat jemput demo, '+shop.area,pickupAt:new Date(Date.now()+86400000).toISOString(),reservation:{contact:name,phone:'080000000000'}}:{})});
  order.createdAt=at(0);order.prepaid=true;
  order.payment={bank:'QRIS',holder:'Simulasi JINJA',number:'',demo:true,sandbox:true,status:'Lunas',amount:order.total,verifiedBy:'Simulasi demo',verifiedAt:at(1)};
  const events=[[0,name,'Pesanan dibuat'],[1,'Simulasi demo','Pembayaran simulasi tercatat lunas']];
  const act=(action,hour,description,fields={})=>{
    changeOrder(order,partner,{action,...fields});
    events.push([hour,shop.name,description]);
  };
  // Pesanan jemput perlu melalui langkah tambahan sebelum bisa dianggap selesai dan diberi ulasan.
  if(pickup){
    order.status='Siap dijemput';order.delivery.pickupAt=at(2);order.delivery.requestedAt=at(2);order.delivery.pickupCourier='Rina';
    act('pickup-dispatch',2,'Kurir berangkat menjemput');act('pickup-received',3,'Cucian tiba di toko');
  }else act('accept',2,'Cucian diterima di toko');
  if(order.items[0].unit==='kg'){
    act('weigh',4,'Berat aktual sesuai estimasi',{actualQuantities:{[serviceId]:quantity}});
    order.weighedAt=at(4);
  }
  act('intake',4,'Kantong diterima',{bags:1,label:order.id,condition:'Baik'});
  act('process',5,'Cucian diproses');
  const days=parseInt(order.items[0].eta,10);order.dueAt=at(5+24*days);
  act('finish',48,'Cucian selesai');order.readyAt=at(48);
  if(pickup){
    act('schedule-return',49,'Jadwal pengantaran dikonfirmasi',{courier:'Rina',scheduledAt:new Date(Date.now()+86400000).toISOString()});
    order.delivery.returnAt=at(50);act('return-dispatch',50,'Kurir berangkat mengantar');
  }
  act('handover',51,'Cucian diserahkan kepada pelanggan',{bags:1,bagCodes:[order.id+'-1']});order.handedAt=at(51);
  changeOrder(order,user,{action:'confirm-completion'});order.confirmedAt=at(52);
  events.push([52,name,'Pelanggan mengonfirmasi pesanan selesai']);
  await snapshotCommission(db, order);
  await db.query('INSERT INTO orders(id,shop_id,customer_id,request_id,doc) VALUES($1,$2,$3,$4,$5)',[order.id,shop.id,username,key,order]);
  for(const [hour,actor,event] of events)await db.query('INSERT INTO order_events(order_id,at,actor,description) VALUES($1,$2,$3,$4)',[order.id,at(hour),actor,event]);
  if(rating!=null)await db.query('INSERT INTO order_reviews(order_id,rating,comment,demo,created_at) VALUES($1,$2,$3,true,$4)',[order.id,rating,comment,at(52)]);
}
