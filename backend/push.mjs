import {sendNotification} from 'web-push';

// Kunci publik diperlukan browser untuk mendaftarkan langganan notifikasi.
export function pushKey(){
  return process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT && process.env.VAPID_PUBLIC_KEY || null;
}
export function validSubscription(subscription){
  if(typeof subscription?.endpoint!=='string'||subscription.endpoint.length>2048||!URL.canParse(subscription.endpoint))return false;
  const url=new URL(subscription.endpoint);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
    /^(fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/.test(url.hostname)&&
    /^[\w-]{87}$/.test(subscription.keys?.p256dh||'')&&/^[\w-]{22}$/.test(subscription.keys?.auth||'');
}
export async function deliverPush(pool){
  if(!pushKey())return;
  for(let i=0;i<20;i++){
    // Ambil antrean pengiriman dari database. Status pengiriman berbeda dari tanda sudah dibaca pada lonceng.
    const {rows}=await pool.query(`WITH due AS (
      SELECT q.event_id,q.endpoint,d.subscription,s.expires FROM push_queue q JOIN push_devices d USING(endpoint)
        JOIN sessions s ON s.digest=d.session_digest WHERE next_at<=now() AND attempts<6 ORDER BY next_at LIMIT 1 FOR UPDATE OF q SKIP LOCKED
    ) UPDATE push_queue q SET attempts=attempts+1,next_at=now()+interval '5 minutes'*(attempts+1)
      FROM due WHERE q.event_id=due.event_id AND q.endpoint=due.endpoint RETURNING due.*`);
    if(!rows.length)break;
    const row=rows[0];
    try{
      if(Number(row.expires)>Date.now())await sendNotification(row.subscription,JSON.stringify({title:'JINJA Laundry',body:'Ada pembaruan pesanan. Masuk untuk melihat rinciannya.'}),
        {TTL:3600,timeout:5000,vapidDetails:{subject:process.env.VAPID_SUBJECT,publicKey:pushKey(),privateKey:process.env.VAPID_PRIVATE_KEY}});
      await pool.query('DELETE FROM push_queue WHERE event_id=$1 AND endpoint=$2',[row.event_id,row.endpoint]);
    }catch(error){
      if([404,410].includes(error.statusCode))await pool.query('DELETE FROM push_devices WHERE endpoint=$1 AND subscription=$2',[row.endpoint,row.subscription]);
    }
  }
}
