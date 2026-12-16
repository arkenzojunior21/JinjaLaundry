import {fail,readPhoto} from './domain.mjs';

export const evidenceSql=`
  CREATE TABLE IF NOT EXISTS ticket_evidence(
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    ticket text NOT NULL, actor text NOT NULL, role text NOT NULL,
    mime text NOT NULL, bytes bytea NOT NULL CHECK(octet_length(bytes)<=2097152),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now()+interval '720 hours'
  );
  CREATE INDEX IF NOT EXISTS ticket_evidence_expiry ON ticket_evidence(expires_at);
  CREATE INDEX IF NOT EXISTS ticket_evidence_order ON ticket_evidence(order_id,ticket);
`;

// Akses mengikuti pesanan. Berkas dan tautannya tidak disalin ke dokumen nota.
export async function evidence(db,user,order,method,id,body,reply){
  reply.header('Cache-Control','private, no-store');
  const allowed=(user.role==='customer'&&order.customerId===user.id)||
    (user.role==='partner'&&user.shopId&&user.shopId===order.shopId)||
    (user.role==='admin'&&(!user.scopes||user.scopes.includes('support')));
  if(!allowed)fail(403,'Akses bukti tidak diizinkan.');
  if(method==='GET'&&id){
    const {rows:[photo]}=await db.query(`
      SELECT mime,bytes FROM ticket_evidence
      WHERE order_id=$1 AND id::text=$2 AND expires_at>now()`,[order.id,id]);
    if(!photo)fail(404,'Foto tidak ditemukan atau sudah kedaluwarsa.');
    return reply.header('Cross-Origin-Resource-Policy','same-origin').type(photo.mime).send(photo.bytes);
  }
  if(id||!['GET','POST'].includes(method))fail(404,'Halaman tidak ditemukan.');
  if(method==='POST'){
    const intake=body.ticket==='Penerimaan';
    if(intake&&!(user.role==='partner'&&order.intake&&order.status==='Diterima'))
      fail(409,'Catat kondisi saat penerimaan sebelum produksi dimulai.');
    const ticket=intake?{number:'Penerimaan',open:true}:order.support;
    if(!ticket?.open||!ticket.number||ticket.number!==body.ticket)fail(409,'Pilih tiket aktif dan segarkan percakapan.');
    // getOrder memegang kunci FOR UPDATE hingga transaksi selesai, termasuk dua unggahan bersamaan.
    const {rows}=await db.query(`
      SELECT id FROM ticket_evidence WHERE order_id=$1 AND ticket=$2 AND expires_at>now() LIMIT 3`,
      [order.id,ticket.number]);
    if(rows.length>=3)fail(409,'Batas tiga foto per tiket tercapai.');
    const {mime,bytes}=readPhoto(body.photo);
    await db.query(`
      INSERT INTO ticket_evidence(order_id,ticket,actor,role,mime,bytes) VALUES($1,$2,$3,$4,$5,$6)`,
      [order.id,ticket.number,user.name,user.role,mime,bytes]);
    const label=intake?'Kondisi awal':user.role==='customer'?'Laporan pelanggan':'Tanggapan';
    await db.query('INSERT INTO order_events(order_id,actor,description) VALUES($1,$2,$3)',
      [order.id,user.name,label+' · '+ticket.number+' · Bukti foto ditambahkan']);
  }
  const {rows}=await db.query(`
    SELECT id,ticket,actor,role,created_at AS "createdAt",expires_at AS "expiresAt"
    FROM ticket_evidence WHERE order_id=$1 AND expires_at>now() ORDER BY created_at,id`,[order.id]);
  return rows;
}
