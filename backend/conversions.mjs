import {fail} from './domain.mjs';

// Kunci pseudonim untuk mencocokkan awal checkout dengan pembeli. Tidak dikirim ke browser.
const key="sha256(convert_to(a.referral_code || ':' || a.id,'UTF8'))";
const today="(now() AT TIME ZONE 'Asia/Jakarta')::date";

export async function startCheckout(db,user){
  if(user?.role!=='customer')fail(403,'Akses ditolak.');
  await db.query(`INSERT INTO checkout_starts(day,customer_key)
    SELECT ${today},${key} FROM accounts a WHERE a.id=$1 AND a.role='customer'
    ON CONFLICT(day,customer_key) DO NOTHING`,[user.id]);
  return {ok:true};
}

export async function conversions(db,user,query={}){
  if(user?.role!=='admin'||(user.scopes&&!user.scopes.includes('finance')))fail(403,'Akses ditolak.');
  const days=Number(query.days??7);
  if(![7,30].includes(days)||query.shop!==undefined)fail(422,'Pilih periode 7 atau 30 hari untuk seluruh toko.');
  const {rows:[counts]}=await db.query(`
    WITH starts AS (
      SELECT customer_key,min(started_at) AS first_at
      FROM checkout_starts
      WHERE day BETWEEN ${today}-($1::int-1) AND ${today} AND started_at<=now()
      GROUP BY customer_key
    ), buyers AS (
      SELECT s.customer_key FROM starts s JOIN accounts a ON ${key}=s.customer_key
      WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id=a.id
        AND (o.doc->>'createdAt')::timestamptz BETWEEN s.first_at AND now())
    )
    SELECT (SELECT count(*)::int FROM starts) AS started,
           (SELECT count(*)::int FROM buyers) AS submitted`,[days]);
  return {days,...counts,percent:counts.started?Math.round(1000*counts.submitted/counts.started)/10:null};
}
