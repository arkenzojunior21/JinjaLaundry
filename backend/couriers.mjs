import {randomUUID} from 'node:crypto';
import {passwordFields} from './auth.mjs';
import {cleanText,fail,changeOrder} from './domain.mjs';
import {updateCommission} from './commission.mjs';

const visits={
  'Siap dijemput':'pickup-dispatch','Dalam penjemputan':'pickup-received',
  'Terjadwal diantar':'return-dispatch','Dalam pengantaran':'handover'
};
export async function couriers(db,user,method,id,body,recordActivity){
  const shop=user.shopId;
  if(user.role==='partner'){
    if(!id&&method==='GET')return (await db.query("SELECT id,name,username FROM accounts WHERE role='courier' AND shop_id=$1 AND NOT suspended ORDER BY name",[shop])).rows;
    if(!id&&method==='POST'){
      const name=cleanText(body.name,'nama kurir',80);
      const username=cleanText(body.username,'nama pengguna',40).toLowerCase();
      if(!/^[a-z0-9_]{3,40}$/.test(username)||typeof body.password!=='string'||body.password.trim().length<8||body.password.length>128)
        fail(422,'Gunakan nama pengguna yang valid dan kata sandi 8–128 karakter.');
      const {hash,salt}=await passwordFields(body.password);
      const result=await db.query("INSERT INTO accounts(id,name,username,role,shop_id,hash,salt) VALUES($1,$2,$3,'courier',$4,$5,$6) ON CONFLICT(username) DO NOTHING RETURNING id,name,username",[randomUUID(),name,username,shop,hash,salt]);
      if(!result.rowCount)fail(409,'Nama pengguna sudah digunakan.');
      await recordActivity(shop,'Akun kurir dibuat · '+username);
      return result.rows[0];
    }
    if(method==='DELETE'&&id){
      const result=await db.query("UPDATE accounts SET suspended=true WHERE id=$1 AND shop_id=$2 AND role='courier'",[id,shop]);
      if(!result.rowCount)fail(404,'Kurir tidak ditemukan.');
      await db.query('DELETE FROM sessions WHERE account_id=$1',[id]);
      await db.query(`UPDATE orders SET doc=doc #- '{delivery,position}' #- '{delivery,arrivedAt}' #- '{delivery,assignedId}'
        WHERE shop_id=$1 AND doc->'delivery'->>'assignedId'=$2`,[shop,id]);
      await recordActivity(shop,'Akses kurir dinonaktifkan · '+id);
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
      action:visits[o.status]
    })).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
  }
  if(!id||method!=='POST')fail(403,'Akses ditolak.');
  const {rows:[row]}=await db.query('SELECT doc FROM orders WHERE id=$1 AND shop_id=$2 FOR UPDATE',[id,shop]);
  const o=row?.doc;
  if(!o?.delivery||!Object.hasOwn(visits,o.status))fail(409,'Kunjungan tidak aktif.');
  let description;
  if(user.role==='partner'){
    const {rows:[driver]}=await db.query("SELECT id,name FROM accounts WHERE id=$1 AND role='courier' AND NOT suspended AND shop_id=$2 FOR SHARE",[body.courierId,shop]);
    if(!driver)fail(404,'Kurir aktif tidak ditemukan.');
    if(o.delivery.assignedId!==driver.id){
      delete o.delivery.arrivedAt;
      delete o.delivery.position;
    }
    o.delivery.assignedId=driver.id;
    o.delivery[o.status.includes('jemput')?'pickupCourier':'returnCourier']=driver.name;
    description='Penugasan kurir · '+driver.name;
  }else{
    if(user.role!=='courier'||o.delivery.assignedId!==user.id)fail(403,'Akses ditolak.');
    if(o.payment?.status!=='Lunas')fail(409,'Periksa pembayaran di toko.');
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
