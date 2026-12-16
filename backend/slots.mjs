import {fail} from './domain.mjs';

const hourMs=3600000;

// Satu kuota per jam untuk jemput dan antar. Hitung seluruh tanggal WIB dalam satu kueri.
async function occupancy(client,shopId,date,orderId){
  const {rows}=await client.query(`
    WITH visits AS (
      SELECT (CASE
        WHEN doc->>'status' IN ('Terjadwal diantar','Dalam pengantaran') THEN doc->'delivery'->>'returnAt'
        WHEN doc->>'status' IN ('Siap dijemput','Dalam penjemputan','Menunggu konfirmasi') THEN doc->'delivery'->>'pickupAt'
        WHEN doc->>'status' IN ('Menunggu jadwal','Menunggu pembayaran')
          AND doc->'payment'->>'status' IS DISTINCT FROM 'Kedaluwarsa'
          AND (doc->'payment' IS NOT NULL OR coalesce(doc->'delivery'->>'holdAt',doc->>'createdAt')::timestamptz >= now()-interval '24 hours')
          THEN doc->'delivery'->>'pickupAt'
      END)::timestamptz AS visit
      FROM orders WHERE shop_id=$1 AND id IS DISTINCT FROM $2 AND doc->'delivery' IS NOT NULL
    )
    SELECT extract(hour FROM visit AT TIME ZONE 'Asia/Jakarta')::int AS hour, count(*)::int AS used
    FROM visits WHERE visit >= $3::timestamptz AND visit < $3::timestamptz + interval '24 hours'
    GROUP BY 1`,[shopId,orderId,date+'T00:00:00+07:00']);
  return new Map(rows.map(({hour,used})=>[hour,used]));
}

function holiday(config,date){
  return config.holidays?.split(',').some(day=>day.trim()===date)??false;
}

export async function visitSlots(client,shop,date,orderId){
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
     new Date(date).toISOString().slice(0,10)!==date) fail(422,'Periksa tanggal kunjungan.');
  if(orderId!==undefined&&typeof orderId!=='string') fail(422,'Periksa nomor pesanan.');
  const config=shop.delivery??(orderId?{}:null);
  if(!config) fail(409,'Toko tidak menyediakan antar-jemput.');
  if(holiday(config,date))return {closed:true,slots:[]};
  const midnight=Date.parse(date+'T00:00:00+07:00');
  const slots=[];
  if(midnight+24*hourMs>Date.now()){
    const counts=await occupancy(client,shop.id,date,orderId);
    for(let hour=config.start??0;hour<(config.end??24);hour++){
      if(midnight+hour*hourMs<=Date.now())continue;
      const remaining=Math.max(0,(config.capacity??100)-(counts.get(hour)??0));
      slots.push({time:String(hour).padStart(2,'0')+':00',remaining});
    }
  }
  return {closed:false,slots};
}

// getShop mengunci baris toko sampai transaksi selesai. Selalu periksa ulang sebelum menulis.
export async function checkVisit(client,shop,value,orderId){
  const stamp=typeof value==='string'?Date.parse(value):NaN;
  if(!Number.isFinite(stamp)||stamp<=Date.now())fail(422,'Pilih jadwal yang masih akan datang.');
  const config=shop.delivery??(orderId?{}:null);
  if(!config)fail(409,'Toko tidak menyediakan antar-jemput.');
  const local=new Date(stamp+7*hourMs);
  const date=local.toISOString().slice(0,10),hour=local.getUTCHours();
  if(hour<(config.start??0)||hour>=(config.end??24)||holiday(config,date))
    fail(409,'Toko tutup pada waktu kunjungan ini.');
  const counts=await occupancy(client,shop.id,date,orderId);
  if((counts.get(hour)??0)>=(config.capacity??100))fail(409,'Slot kurir penuh. Pilih jam lain.');
}
