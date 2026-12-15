import {updateCommission} from './commission.mjs';
import {transaction} from './postgres.mjs';

// Tugas berkala memeriksa pesanan yang memerlukan pembaruan walau pelanggan sudah menutup browser.
export async function maintainOrders(pool,gateway,logger){
  await transaction(pool,async db=>{
    await db.query('DELETE FROM sessions WHERE expires<=$1',[Date.now()]);
    for(const table of ['email_challenges','receipt_links','password_resets'])
      await db.query('DELETE FROM '+table+' WHERE expires_at<=now()');
    await db.query("DELETE FROM push_queue WHERE attempts>=6 AND next_at<now()-interval '7 days'");
    const result=await db.query(`WITH candidates AS (
      SELECT id FROM orders WHERE doc->>'status' IN ('Menunggu jadwal','Menunggu pembayaran')
      AND doc->'payment' IS NULL AND (doc->>'createdAt')::timestamptz<now()-interval '24 hours'
      ORDER BY sequence LIMIT 100 FOR UPDATE SKIP LOCKED
    ) UPDATE orders SET doc=doc || jsonb_build_object('status','Dibatalkan','grossAmount',0,'reason','Permintaan tanpa tagihan kedaluwarsa setelah 24 jam.')
    FROM candidates WHERE orders.id=candidates.id RETURNING orders.id`);
    for(const {id} of result.rows)await db.query("INSERT INTO order_events(order_id,actor,description) VALUES($1,'Sistem','Permintaan tanpa tagihan kedaluwarsa')",[id]);
  });
  if(!gateway.enabled)return;
  for(let i=0;i<10;i++){
    const {rows}=await pool.query(`WITH due AS (
      SELECT id FROM orders WHERE doc->'payment'->>'provider'='midtrans' AND doc->'payment'->>'sandbox'='true'
        AND doc->'payment'->>'status'='Menunggu transfer' AND (checked_at IS NULL OR checked_at<now()-interval '5 minutes')
        ORDER BY checked_at NULLS FIRST,sequence LIMIT 1 FOR UPDATE SKIP LOCKED
    ) UPDATE orders SET checked_at=now() FROM due WHERE orders.id=due.id RETURNING orders.id,orders.doc`);
    // Jika kueri tidak menghasilkan pekerjaan, hentikan iterasi agar server tidak terus meminta data kosong.
    if(!rows.length)break;
    const {id,doc}=rows[0], original=JSON.stringify(doc);
    try{await gateway.sync(doc,false)}catch(error){logger.warn({orderId:id,status:error.status},'Periksa transaksi merchant');continue}
    if(original===JSON.stringify(doc))continue;
    await transaction(pool,async db=>{
      const updated=await db.query('UPDATE orders SET doc=$2 WHERE id=$1 AND doc=$3::jsonb',[id,updateCommission(doc),original]);
      if(updated.rowCount&&doc.payment.status!=='Menunggu transfer')
        await db.query("INSERT INTO order_events(order_id,actor,description) VALUES($1,'Midtrans',$2)",[id,doc.payment.status]);
    });
  }
}
