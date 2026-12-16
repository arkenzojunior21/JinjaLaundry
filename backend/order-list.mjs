import {fail} from './domain.mjs';

// Pisahkan status akhir dari antrean yang masih membutuhkan tindakan.
const closed="doc->>'status' IN ('Dibatalkan','Ditolak','Sudah diserahkan','Selesai')";
const done="doc->>'status' IN ('Sudah diserahkan','Selesai')";
const central="doc->'payment'->>'provider'='midtrans' AND doc->'payment'->>'status'='Lunas'";
const weigh="doc->>'status'='Diterima' AND doc->>'weightStatus' IN ('none','declined') AND doc->'items' @> '[{\"unit\":\"kg\"}]'";
const confirmation="doc->>'status'='Menunggu konfirmasi' AND COALESCE(doc->'payment'->>'status','')<>'Menunggu verifikasi'";
const waiting="doc->'payment'->>'status'='Menunggu verifikasi'";
const payable="(coalesce((doc->>'availableAmount')::bigint,0) > 0)";
const paidOut="(doc ? 'payout' AND (doc->>'outstandingAmount')::bigint = 0)";
// Nama antrean pada dashboard dipetakan ke kondisi SQL di sini.
const queues={
 'Riwayat':closed,'Meja timbang':weigh,'Bantuan pesanan':"doc->'support'->>'open'='true'",'Pencairan Mitra':central,
 'Pembayaran':"doc->'payment' IS NOT NULL",'Penjemputan':"doc->'delivery' IS NOT NULL AND doc->>'status' IN ('Menunggu jadwal','Menunggu pembayaran','Menunggu konfirmasi','Siap dijemput','Dalam penjemputan')",
 'Pengantaran':"doc->>'status' IN ('Siap diantar','Terjadwal diantar','Dalam pengantaran')"
};
export async function orderList(db,user,query,summary=false){
 const scope=user.role==='partner'?'shop_id=$1':user.role==='customer'?'customer_id=$1':'$1::text IS NULL';
 const values=[user.role==='partner'?user.shopId:user.role==='customer'?user.id:null];
 if(summary)return (await db.query(`SELECT shop_id,count(*)::int AS total,
 count(*) FILTER(WHERE ${done})::int AS completed,count(*) FILTER(WHERE ${weigh})::int AS weighing,
 count(*) FILTER(WHERE ${confirmation})::int AS confirmation,
 count(*) FILTER(WHERE ${waiting})::int AS waiting,
 count(*) FILTER(WHERE ${payable})::int AS payable,
 coalesce(sum((doc->'payment'->>'amount')::bigint) FILTER(WHERE ${central}),0)::float8 AS gross,
 coalesce(sum((doc->>'commissionAmount')::bigint),0)::float8 AS commission,
 coalesce(sum((doc->>'netAmount')::bigint),0)::float8 AS partner,
 coalesce(sum((doc->>'availableAmount')::bigint),0)::float8 AS available,
 coalesce(sum((doc->>'outstandingAmount')::bigint),0)::float8 AS outstanding,
 coalesce(sum((doc->>'recoveryAmount')::bigint),0)::float8 AS recovery,
 coalesce(sum((doc->>'adjustmentAmount')::bigint),0)::float8 AS adjustments,
 coalesce(sum((doc->'payout'->>'amount')::bigint) FILTER(WHERE ${central}),0)::float8 AS paid
 FROM orders WHERE ${scope} GROUP BY shop_id`,values)).rows;
 const where=[scope];
 if(query.queue==='Pesanan' && user.role==='partner')where.push('NOT ('+closed+')');
 else if(Object.hasOwn(queues,query.queue))where.push(queues[query.queue]);
 const add=value=>{values.push(value);return '$'+values.length};
 const schedule=query.queue==='Penjemputan'?"doc->'delivery'->>'pickupAt'":query.queue==='Pengantaran'?"doc->'delivery'->>'returnAt'":null;
 // Urutan prioritas menentukan pesanan mana yang dilihat petugas terlebih dahulu.
 const priority=schedule?`coalesce(${schedule},'')`:null;
 if(query.queue==='Pembayaran' && query.pending==='1')where.push(waiting);
 if(query.queue==='Pesanan' && query.status==='Menunggu konfirmasi' && user.role==='partner')where.push(confirmation);
 if(query.queue==='Pencairan Mitra'){
   if(query.bank)where.push("doc->'payment'->>'bank'="+add(query.bank));
   if(query.shop)where.push('shop_id='+add(query.shop));
   if(query.payout==='Siap dicairkan')where.push(payable);
   if(query.payout==='Sudah ditransfer')where.push(paidOut);
   if(query.payout==='Belum memenuhi syarat')where.push(`NOT ${payable} AND NOT coalesce(${paidOut},false)`);
 }
 if(query.before){
   const [seq,date,...rest]=String(query.before).split('|');
   if(!/^[1-9]\d{0,17}$/.test(seq)||rest.length||(schedule?(date===undefined||date.length>40):date!==undefined))fail(422,'Halaman tidak valid.');
   const marker=add(seq);
   where.push(schedule?`(${priority}>${add(date)} OR (${priority}=$${values.length} AND sequence<${marker}))`:'sequence<'+marker);
 }
 if(query.q){
   if(typeof query.q!=='string'||query.q.length>120)fail(422,'Pencarian terlalu panjang.');
   values.push(query.q);where.push("strpos(lower(concat_ws(' ',id,doc->>'shopName',doc->>'customerName')),lower($"+values.length+'))>0');
 }
 let pagination;
 if(user.role==='customer' && query.page==='1' && query.customerPage!==undefined){
   if(!/^[1-9]\d{0,8}$/.test(query.customerPage))fail(422,'Halaman tidak valid.');
   const terminal="doc->>'status' IN ('Selesai','Ditolak','Dibatalkan')";
   if(query.group==='active')where.push('NOT ('+terminal+')');
   if(query.group==='closed')where.push(terminal);
   if(query.date){
     const start=new Date(query.date+'T00:00:00+07:00');
     if(!/^\d{4}-\d{2}-\d{2}$/.test(query.date) || !Number.isFinite(+start) ||
       new Date(+start+7*3600000).toISOString().slice(0,10)!==query.date)fail(422,'Tanggal tidak valid.');
     where.push(`(doc->>'createdAt')::timestamptz >= ${add(start)} AND (doc->>'createdAt')::timestamptz < ${add(new Date(+start+86400000))}`);
   }
   if(query.method==='pickup')where.push("doc->>'delivery' IS NOT NULL");
   if(query.method==='self')where.push("doc->>'delivery' IS NULL");
   const {rows:counts}=await db.query("SELECT doc->>'status' AS status,count(*)::int AS count FROM orders WHERE "+where.join(' AND ')+" GROUP BY 1 ORDER BY 1",values);
   const total=counts.reduce((sum,row)=>sum+(!query.status||query.status==='Semua'||query.status===row.status?row.count:0),0);
   const size=5;
   const pageNumber=Math.min(Number(query.customerPage),Math.max(1,Math.ceil(total/size)));
   pagination={total,size,pageNumber,statuses:counts.map(row=>row.status)};
 }
 if(query.status && query.status!=='Semua'){values.push(query.status);where.push("doc->>'status'=$"+values.length)}
 const review=user.role==='customer'?", (SELECT jsonb_build_object('rating',rating,'comment',comment) FROM order_reviews WHERE order_id=orders.id) AS review":"";
 const photo=user.role==='partner'?", EXISTS(SELECT 1 FROM account_profiles WHERE account_id=orders.customer_id AND photo<>'') AS has_photo":"";
 const activity=user.role==='customer'?`, greatest(
   (doc->>'createdAt')::timestamptz, (doc->'payment'->>'verifiedAt')::timestamptz,
   (SELECT at FROM order_events WHERE order_id=orders.id ORDER BY id DESC LIMIT 1)
 ) AS updated_at`:'';
 const sort=pagination?'updated_at DESC, ':priority?priority+' ASC, ':'';
 const limit=pagination?' LIMIT '+pagination.size+' OFFSET '+add((pagination.pageNumber-1)*pagination.size):' LIMIT 51';
 const {rows}=await db.query('SELECT sequence,doc'+review+photo+activity+(priority?', '+priority+' AS slot':'')+' FROM orders WHERE '+where.join(' AND ')+' ORDER BY '+sort+'sequence DESC'+limit,values);
 const customerOrder=r=>({...r.doc,updatedAt:r.updated_at,...(r.review?{review:r.review}:{})});
 if(pagination)return {...pagination,orders:rows.map(customerOrder),next:null};
 return {orders:rows.slice(0,50).map(r=>r.has_photo?{...r.doc,customerPhoto:"/api/orders/"+encodeURIComponent(r.doc.id)+"/customer-photo"}:r.updated_at?customerOrder(r):r.doc),next:rows.length>50?rows[49].sequence+(schedule?'|'+rows[49].slot:''):null};
}
