import {randomUUID} from 'node:crypto';
import {cleanText,mobileNumber,fail,changeOrder} from './domain.mjs';
import {updateCommission} from './commission.mjs';

const visits={
  'Siap dijemput':'pickup-dispatch','Dalam penjemputan':'pickup-received',
  'Terjadwal diantar':'return-dispatch','Dalam pengantaran':'handover'
};
export async function couriers(db,user,method,id,body,recordActivity){
  const shop=user.shopId;
  if(user.role==='partner'){
    if(!id&&method==='GET')return (await db.query(
      "SELECT id,name,doc->>'phone' AS phone FROM shop_resources WHERE kind='courier' AND shop_id=$1 ORDER BY lower(name),id",[shop])).rows;
    if(!id&&method==='POST'){
      const name=cleanText(body.name,'nama kurir',80);
      const phone=mobileNumber(body.phone,'nomor HP kurir');
      const id=randomUUID();
      const result=await db.query("INSERT INTO shop_resources(id,shop_id,kind,name,doc) VALUES ($1,$2,'courier',$3,$4) ON CONFLICT DO NOTHING RETURNING id,name,doc->>'phone' AS phone",[id,shop,name,{phone}]);
      if(!result.rowCount)fail(409,'Nama kurir sudah digunakan di toko ini.');
      await recordActivity(shop,'Kontak kurir ditambahkan · '+name);
      return result.rows[0];
    }
    if(method==='DELETE'&&id){
      const result=await db.query("DELETE FROM shop_resources WHERE id::text=$1 AND shop_id=$2 AND kind='courier' RETURNING name",[id,shop]);
      if(!result.rowCount)fail(404,'Kurir tidak ditemukan.');
      await recordActivity(shop,'Kontak kurir dihapus · '+result.rows[0].name);
      return {ok:true};
    }
  }
  if(user.role==='courier'&&!id&&method==='GET'){
    const result=await db.query("SELECT doc FROM orders WHERE shop_id=$1 AND doc->'delivery'->>'assignedId'=$2 AND doc->>'status'=ANY($3::text[])",[shop,user.id,Object.keys(visits)]);
    return result.rows.map(({doc:o})=>({
      id:o.id,arrivedAt:o.delivery.arrivedAt,status:o.status,address:o.delivery.address,pin:o.delivery.pin,
      position:Date.parse(o.delivery.position?.at)>Date.now()-900000?o.delivery.position:undefined,
      contact:o.reservation?.contact,phone:o.reservation?.phone,bags:o.intake?.bags,
      time:o.status.includes('jemput')?o.delivery.pickupAt:o.delivery.returnAt,
      cashDue:o.status==='Dalam pengantaran'&&o.payment?.status==='Menunggu pembayaran tunai'?o.total:undefined,
      action:visits[o.status]
    })).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
  }
  if(!id||method!=='POST')fail(403,'Akses ditolak.');
  const {rows:[row]}=await db.query('SELECT doc FROM orders WHERE id=$1 AND shop_id=$2 FOR UPDATE',[id,shop]);
  const o=row?.doc;
  if(!o?.delivery||!Object.hasOwn(visits,o.status))fail(409,'Kunjungan tidak aktif.');
  let description;
  if(user.role==='partner'){
    const {rows:[driver]}=await db.query("SELECT name,doc->>'phone' AS phone FROM shop_resources WHERE id::text=$1 AND kind='courier' AND shop_id=$2 FOR SHARE",[body.courierId,shop]);
    if(!driver)fail(404,'Kontak kurir tidak ditemukan.');
    delete o.delivery.assignedId;
    delete o.delivery.arrivedAt;
    delete o.delivery.position;
    const visit=o.status.includes('jemput')?'pickup':'return';
    o.delivery[visit+'Courier']=driver.name;
    o.delivery[visit+'CourierPhone']=driver.phone;
    description='Penugasan kurir · '+driver.name;
  }else{
    if(user.role!=='courier'||o.delivery.assignedId!==user.id)fail(403,'Akses ditolak.');
    if(!['Lunas','Menunggu pembayaran tunai'].includes(o.payment?.status))fail(409,'Periksa pembayaran di toko.');
    const travelling=['Dalam pengantaran','Dalam penjemputan'].includes(o.status);
    if(body.action==='stop-location'&&travelling){
      if(!o.delivery.position)return {ok:true};
      delete o.delivery.position;
      description='Kurir berhenti membagikan lokasi';
    }else if(body.action==='location'&&travelling){
      if(o.delivery.arrivedAt)fail(409,'Kunjungan sudah tiba.');
      const {lat,lng}=body;
      if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)fail(422,'Lokasi tidak valid.');
      const live=body.live===true;
      if(!live||!o.delivery.position?.live)description=live?'Kurir mulai membagikan lokasi perjalanan':'Kurir membagikan titik perjalanan';
      o.delivery.position={lat,lng,at:new Date().toISOString(),live};
    }else if(body.action==='arrive'&&travelling){
      if(o.delivery.arrivedAt)fail(409,'Kedatangan sudah dicatat.');
      o.delivery.arrivedAt=new Date().toISOString();
      delete o.delivery.position;
      description='Kurir tiba di alamat';
    }else{
      if(body.action!==visits[o.status]&&body.action!=='delivery-failed')fail(409,'Periksa kembali tahap kunjungan.');
      if(travelling&&body.action!=='delivery-failed'){
        if(!o.delivery.arrivedAt)fail(409,'Catat kedatangan terlebih dahulu.');
        const proof=cleanText(body.proof,'nama penerima atau pemberi cucian',80);
        (o.delivery.proofs??=[]).push({by:user.id,name:proof,at:new Date().toISOString(),action:body.action});
      }
      changeOrder(o,{role:'partner',shopId:shop,id:user.id},body);
      if(travelling){delete o.delivery.assignedId;delete o.delivery.arrivedAt;delete o.delivery.position}
      description=body.action==='delivery-failed'?'Kunjungan gagal · '+o.delivery.lastIncident:o.status;
    }
  }
  await db.query('UPDATE orders SET doc=$1 WHERE id=$2',[updateCommission(o),id]);
  if(description)await db.query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',[id,user.name,description]);
  return {ok:true};
}
