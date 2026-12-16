import {cleanText,fail} from './domain.mjs';

const today="(now() AT TIME ZONE 'Asia/Jakarta')::date";

async function associate(client,id,value){
  const code=cleanText(value,'kode teman',16).toUpperCase();
  if(!/^[A-F0-9]{16}$/.test(code))fail(422,'Periksa kode teman.');
  // Urutkan penautan agar dua permintaan serentak tidak membentuk siklus.
  await client.query("SELECT pg_advisory_xact_lock(hashtext('jinja-referral'))");
  const {rows:[friend]}=await client.query(`
    WITH RECURSIVE chain AS (
      SELECT id,referred_by FROM accounts WHERE referral_code=$1 AND role='customer' AND NOT suspended
      UNION
      SELECT a.id,a.referred_by FROM accounts a JOIN chain c ON c.referred_by=a.id
    )
    SELECT id,EXISTS(SELECT 1 FROM chain WHERE id=$2) AS cycle
    FROM accounts WHERE referral_code=$1 AND role='customer' AND NOT suspended`,[code,id]);
  if(!friend||friend.cycle)fail(422,'Kode teman tidak dapat digunakan.');
  const result=await client.query('UPDATE accounts SET referred_by=$2 WHERE id=$1 AND referred_by IS NULL',[id,friend.id]);
  if(!result.rowCount)fail(409,'Akun sudah terhubung ke kode teman.');
}

// Rencana hanya menyimpan contoh pesanan dan tanggal, tanpa membuat pesanan atau tagihan.
async function managePlan(client,id,body){
  const orderId=cleanText(body.orderId,'nomor pesanan');
  if(body.action==='plan-create'){
    if(![7,14,30].includes(body.days))fail(422,'Pilih interval rencana.');
    const result=await client.query(`
      INSERT INTO laundry_plans(customer_id,order_id,days,due)
      SELECT customer_id,id,$3::int,${today}+$3::int FROM orders
      WHERE customer_id=$1 AND id=$2 AND doc->>'status'='Selesai'
      ON CONFLICT(customer_id) DO NOTHING`,[id,orderId,body.days]);
    if(!result.rowCount)fail(409,'Pilih pesanan selesai milik Anda dan batalkan rencana lama terlebih dahulu.');
    return;
  }
  const commands={
    'plan-pause':'UPDATE laundry_plans SET paused=true WHERE NOT paused',
    'plan-resume':`UPDATE laundry_plans SET paused=false,due=${today}+days WHERE paused`,
    'plan-next':`UPDATE laundry_plans SET due=${today}+days WHERE NOT paused AND due<=${today}`,
    'plan-cancel':'DELETE FROM laundry_plans WHERE true'
  };
  if(!Object.hasOwn(commands,body.action))fail(422,'Periksa pilihan rencana.');
  const result=await client.query(commands[body.action]+' AND customer_id=$1 AND order_id=$2',[id,orderId]);
  if(!result.rowCount)fail(409,'Rencana sudah berubah. Muat ulang halaman.');
}

// Poin demo mengikuti pesanan yang selesai, tanpa kredit uang atau perubahan tagihan.
export async function loyalty(client,id,method,body){
  if(method==='PATCH'){
    if(body.action==='refer')await associate(client,id,body.code);
    else if(typeof body.action==='string'&&body.action.startsWith('plan-'))await managePlan(client,id,body);
    else if(body.action==='reminder'){
      if(![null,7,14,30].includes(body.days))fail(422,'Pilih interval pengingat.');
      await client.query(`UPDATE accounts SET reminder_days=$2,reminder_due=${today}+$2::int WHERE id=$1`,[id,body.days]);
    }else if(body.action==='acknowledge'){
      const result=await client.query(`UPDATE accounts SET reminder_due=${today}+reminder_days
        WHERE id=$1 AND reminder_days IS NOT NULL AND reminder_due<=${today}`,[id]);
      if(!result.rowCount)fail(409,'Belum ada pengingat yang jatuh tempo.');
    }else fail(422,'Periksa pengaturan program pelanggan.');
  }else if(method!=='GET')fail(405,'Metode tidak tersedia.');
  const {rows:[summary]}=await client.query(`
    SELECT referral_code AS code,referred_by IS NOT NULL AS linked,
      reminder_days AS days,to_char(reminder_due,'YYYY-MM-DD') AS "nextDate",
      coalesce(reminder_due<=${today},false) AS due,
      (SELECT jsonb_build_object('orderId',p.order_id,'shopName',o.doc->>'shopName',
        'days',p.days,'paused',p.paused,'due',NOT p.paused AND p.due<=${today},
        'nextDate',to_char(p.due,'YYYY-MM-DD'))
        FROM laundry_plans p JOIN orders o ON o.id=p.order_id AND o.customer_id=p.customer_id
        WHERE p.customer_id=$1) AS plan,
      (SELECT count(*)::int FROM accounts WHERE referred_by=$1) AS invited,
      (SELECT count(*)::int FROM orders WHERE customer_id=$1 AND doc->>'status'='Selesai') AS completed
    FROM accounts WHERE id=$1`,[id]);
  return {...summary,points:summary.completed*10};
}
