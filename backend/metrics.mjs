import {fail} from './domain.mjs';

// Antrean aktif tidak dibatasi tanggal. Statistik periode mengikuti tanggal pesanan WIB.
export async function metrics(db,user,query={}){
  const partner=user?.role==='partner';
  if(!partner&&(user?.role!=='admin'||(user.scopes&&!user.scopes.includes('finance'))))fail(403,'Akses ditolak.');
  if(partner&&(!user.shopId||(query.shop&&query.shop!==user.shopId)))fail(403,'Akses toko ditolak.');
  const shop=partner?user.shopId:query.shop||null;
  const days=Number(query.days??7);
  if((shop!==null&&typeof shop!=='string')||![7,30].includes(days))fail(422,'Periksa toko dan periode.');
  const {rows}=await db.query(`
    WITH scope AS (
      SELECT id,customer_id,doc->>'status' AS status,doc->'support' AS ticket,
        doc->'balance' AS balance,doc->'payment'->>'status' AS payment,
        doc->'items' AS items,(doc->>'createdAt')::timestamptz AS created,
        (doc->>'dueAt')::timestamptz AS due,(doc->>'readyAt')::timestamptz AS ready,
        doc->>'status'='Diproses' OR (doc->>'status'='Diterima' AND doc ? 'intake') AS working
      FROM orders WHERE ($1::text IS NULL OR shop_id=$1)
    ), live AS (
      SELECT count(*) FILTER(WHERE working)::int AS production,
        count(*) FILTER(WHERE working AND due<now())::int AS overdue,
        count(*) FILTER(WHERE working AND due IS NULL)::int AS missing,
        count(*) FILTER(WHERE ticket->>'open'='true')::int AS tickets,
        count(*) FILTER(WHERE ticket->>'open'='true' AND (ticket->>'dueAt')::timestamptz<now())::int AS late,
        count(*) FILTER(WHERE ticket->>'open'='true' AND ticket ? 'escalatedAt')::int AS escalated,
        count(*) FILTER(WHERE (balance->>'amount')::bigint<0 AND balance->>'closedAt' IS NULL)::int AS refunds,
        coalesce(sum(-(balance->>'amount')::bigint) FILTER(WHERE (balance->>'amount')::bigint<0 AND balance->>'closedAt' IS NULL),0)::float8 AS amount,
        count(*) FILTER(WHERE payment IN ('Menunggu transfer','Menunggu verifikasi') AND status NOT IN ('Dibatalkan','Ditolak'))::int AS pending,
        count(*) FILTER(WHERE status='Menunggu pembayaran' AND payment='Kedaluwarsa')::int AS expired
      FROM scope
    ), recent AS (
      SELECT * FROM scope WHERE created>=(((now() AT TIME ZONE 'Asia/Jakarta')::date-($2::int-1))::timestamp AT TIME ZONE 'Asia/Jakarta') AND created<=now()
    ), fulfilled AS (
      SELECT * FROM recent WHERE status IN ('Selesai','Sudah diserahkan')
    ), buyers AS (
      SELECT customer_id,count(*) AS n FROM fulfilled GROUP BY customer_id
    ), popular AS (
      SELECT item->>'name' AS name,count(DISTINCT id)::int AS orders
      FROM fulfilled CROSS JOIN LATERAL jsonb_array_elements(items) item
      GROUP BY 1 ORDER BY orders DESC,name LIMIT 5
    )
    SELECT live.*,now() AS at,
      (SELECT count(*)::int FROM recent) AS orders,
      (SELECT count(*)::int FROM recent WHERE payment='Lunas') AS paid,
      (SELECT count(*)::int FROM fulfilled) AS completed,
      (SELECT count(*)::int FROM buyers) AS customers,
      (SELECT count(*)::int FROM buyers WHERE n>=2) AS repeat,
      (SELECT count(*)::int FROM recent WHERE ready IS NOT NULL AND due IS NOT NULL) AS measured,
      (SELECT count(*)::int FROM recent WHERE ready<=due) AS punctual,
      coalesce((SELECT json_agg(popular ORDER BY orders DESC,name) FROM popular),'[]') AS services
    FROM live
  `,[shop,days]);
  return rows[0];
}
