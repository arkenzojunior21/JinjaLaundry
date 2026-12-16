import {fail} from './domain.mjs';

export function commissionDetails(order) {
  const rate = order.commissionRate ?? 0;
  const paid = order.payment?.status === 'Lunas';
  const complete = ['Sudah diserahkan', 'Selesai'].includes(order.status);
  const cancelled = ['Ditolak', 'Dibatalkan'].includes(order.status);
  const adjustment = (order.priorAdjustments ?? 0) + (order.balance?.amount ?? 0);
  const gross = cancelled ? 0 : paid ? Math.max(0, order.payment.amount + adjustment) : order.total;
  const recognized = paid && complete;
  // Tarif dalam basis poin. Bulatkan sekali pada sisa bruto setelah semua refund.
  const fee = recognized ? Math.floor((gross * Math.round(rate * 100) + 5000) / 10000) : 0;
  const net = recognized ? gross - fee : 0;
  const central = order.payment?.provider === 'midtrans';
  // Tambahan berat positif diterima langsung oleh toko, bukan bagian titipan Midtrans.
  const direct = (order.priorAdjustments ?? 0) - (order.priorRefunds ?? 0)
    + Math.max(0, order.balance?.amount ?? 0);
  const due = recognized && central ? net - direct - (order.payout?.amount ?? 0) : 0;
  const held = order.status!=='Selesai' || order.support?.open || (order.balance && !order.balance.closedAt);
  return {
    commissionRate: rate, commissionSettingId: order.commissionSettingId ?? null,
    grossAmount: gross, commissionAmount: fee, netAmount: net,
    adjustmentAmount: adjustment, availableAmount: held ? 0 : Math.max(0, due),
    outstandingAmount: Math.max(0, due), recoveryAmount: Math.max(0, -due)
  };
}

export function updateCommission(order) {
  return Object.assign(order, commissionDetails(order));
}

export function publicOrder(order) {
  const view = {...order};
  for (const key of Object.keys(commissionDetails(order))) delete view[key];
  delete view.payout;
  delete view.calendar;
  if(view.delivery){
    view.delivery={...view.delivery};
    delete view.delivery.assignedId;
    delete view.delivery.proofs;
    delete view.delivery.pickupCourierPhone;
    if(view.status!=='Dalam pengantaran')delete view.delivery.returnCourierPhone;
  }
  delete view.intake;
  if(view.production)view.production=view.production.map(({step,at})=>({step,at}));
  return view;
}

export async function snapshotCommission(client, order) {
  await client.query('SELECT pg_advisory_xact_lock_shared(9821457)');
  const {rows:[current]} = await client.query('SELECT id,percentage FROM commission_settings ORDER BY id DESC LIMIT 1');
  order.commissionSettingId = current.id;
  order.commissionRate = Number(current.percentage);
  updateCommission(order);
}

export async function settings(client, user, method, body) {
  if (user.scopes) fail(403, 'Pengaturan komisi khusus Super Admin.');
  if (method === 'POST') {
    const value = body.percentage;
    if (!['number','string'].includes(typeof value) || !/^\d{1,3}(\.\d{1,2})?$/.test(String(value)) || Number(value)>100)
      fail(422,'Masukkan persentase 0–100 dengan maksimal dua desimal.');
    await client.query('SELECT pg_advisory_xact_lock(9821457)');
    const {rows:[latest]} = await client.query('SELECT id,percentage FROM commission_settings ORDER BY id DESC LIMIT 1');
    if (Number(latest.percentage) !== Number(value)) {
      if (body.version !== undefined && body.version !== latest.id)
        fail(409,'Tarif telah berubah. Muat ulang halaman sebelum menyimpan.');
      await client.query('INSERT INTO commission_settings(percentage,changed_by) VALUES($1,$2)',[value,user.id]);
    }
  }
  return (await client.query(`SELECT c.id, c.percentage::float8 AS percentage,
    lag(c.percentage::float8) OVER (ORDER BY c.id) AS previous,
    c.created_at, c.effective_at, a.username
    FROM commission_settings c LEFT JOIN accounts a ON a.id=c.changed_by ORDER BY c.id DESC`)).rows;
}
