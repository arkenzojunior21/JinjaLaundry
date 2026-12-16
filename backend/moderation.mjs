import {cleanText,fail} from './domain.mjs';

const validId=value=>typeof value==='string'&&/^[1-9][0-9]{0,17}$/.test(value);

// Dipanggil dalam transaksi API. Versi mencegah formulir lama membatalkan keputusan admin lain.
export async function moderation(client,user,method,id,query,body,recordActivity){
  if(user?.role!=='admin'||(user.scopes&&!user.scopes.includes('support')))fail(403,'Perlu akses dukungan admin.');
  if(method==='GET'&&!id){
    if(query.before!==undefined&&!validId(query.before))fail(422,'Halaman ulasan tidak valid.');
    if(query.visibility!==undefined&&!['all','hidden','visible'].includes(query.visibility))fail(422,'Filter ulasan tidak valid.');
    const hidden=!query.visibility||query.visibility==='all'?null:query.visibility==='hidden';
    const {rows}=await client.query(`
      SELECT r.id,r.comment,r.rating,r.hidden,r.demo,r.created_at,r.moderation_reason AS reason,
        r.moderation_version AS version,r.order_id,s.doc->>'name' AS shop
      FROM order_reviews r JOIN orders o ON o.id=r.order_id JOIN shops s ON s.id=o.shop_id
      WHERE ($1::bigint IS NULL OR r.id<$1) AND ($2::boolean IS NULL OR r.hidden=$2)
      ORDER BY r.id DESC LIMIT 11`,[query.before??null,hidden]);
    return {reviews:rows.slice(0,10),next:rows.length>10?rows[9].id:null};
  }
  if(method!=='PATCH'||!validId(id))fail(404,'Ulasan tidak ditemukan.');
  const reason=cleanText(body.reason,'alasan moderasi',300);
  if(typeof body.hidden!=='boolean'||!Number.isSafeInteger(body.version)||body.version<0)
    fail(422,'Periksa tindakan moderasi.');
  const {rows:[review]}=await client.query(`
    SELECT r.hidden,r.moderation_version,r.order_id,o.shop_id FROM order_reviews r
    JOIN orders o ON o.id=r.order_id WHERE r.id=$1 FOR UPDATE OF r`,[id]);
  if(!review)fail(404,'Ulasan tidak ditemukan.');
  if(review.hidden===body.hidden||review.moderation_version!==body.version)
    fail(409,'Ulasan berubah. Muat ulang sebelum melanjutkan.');
  await client.query(`UPDATE order_reviews SET hidden=$2,moderation_reason=$3,
    moderation_version=moderation_version+1 WHERE id=$1`,[id,body.hidden,reason]);
  await recordActivity(review.shop_id,'Ulasan #'+id+(body.hidden?' disembunyikan':' dipulihkan')+' · '+reason,review.order_id);
  return {hidden:body.hidden};
}
