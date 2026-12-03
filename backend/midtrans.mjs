import {createHash,timingSafeEqual} from 'node:crypto';
import {fail} from './domain.mjs';

export function midtrans(serverKey = '', live = false, send = fetch) {
  const base = live ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
  async function call(path, body) {
    if (!serverKey) fail(503,'Konfigurasi merchant QRIS belum tersedia.');
    const authorization = 'Basic '+Buffer.from(serverKey+':').toString('base64');
    let response;
    try {
      response = await send(base+'/v2/'+path,{method:body?'POST':'GET',
        headers:{Authorization:authorization,'Content-Type':'application/json',Accept:'application/json'},
        body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(7000)});
      const data = await response.json();
      if (String(data.status_code)==='404' && !body) return null;
      if (!response.ok || !['200','201','202'].includes(String(data.status_code))) throw new Error();
      return data;
    } catch { fail(503,'Status QRIS belum dapat diperiksa. Coba kembali sebentar lagi.'); }
  }
  return {
    enabled: Boolean(serverKey),
    sandbox: !live,
    signed(body) {
      if (!serverKey || !/^[a-f0-9]{128}$/i.test(body.signature_key||'')) return false;
      const hash=createHash('sha512').update(body.order_id+body.status_code+body.gross_amount+serverKey).digest();
      return timingSafeEqual(hash,Buffer.from(body.signature_key,'hex'));
    },
    async sync(order, allowCreate) {
      const p=order.payment;
      if (p.status==='Lunas' || p.status==='Kedaluwarsa') return;
      let result=await call(encodeURIComponent(p.reference)+'/status');
      if (!result && allowCreate && !p.transactionId) {
        result=await call('charge',{payment_type:'qris',transaction_details:{order_id:p.reference,gross_amount:p.amount}});
      }
      if (!result) fail(503,'Menunggu transaksi tersedia di gateway.');
      if (result.order_id!==p.reference || Number(result.gross_amount)!==p.amount ||
          result.currency!=='IDR' || result.payment_type!=='qris' || !result.transaction_id ||
          (p.transactionId && result.transaction_id!==p.transactionId)) fail(409,'Rincian transaksi gateway tidak cocok.');
      p.transactionId=result.transaction_id;
      if (result.transaction_status==='settlement' && (!result.fraud_status || result.fraud_status==='accept')) {
        p.status='Lunas';p.verifiedBy='midtrans';p.verifiedAt=new Date().toISOString();
        if (order.prepaid) order.status='Menunggu konfirmasi';
        delete p.qr;delete p.qrPayload;
      } else if (['expire','deny','cancel','failure'].includes(result.transaction_status)) {
        p.status='Kedaluwarsa';delete p.qr;delete p.qrPayload;
      } else if (result.transaction_status==='pending') {
        if (typeof result.qr_string==='string' && result.qr_string.length>0 && result.qr_string.length<=2048) p.qrPayload=result.qr_string;
        const action=result.actions?.find(a=>a.name==='generate-qr-code-v2') || result.actions?.find(a=>a.name==='generate-qr-code');
        p.qr=action?.url?.startsWith(base+'/')?action.url:p.qr||base+'/v2/qris/'+encodeURIComponent(p.transactionId)+'/qr-code';
      }
    }
  };
}
