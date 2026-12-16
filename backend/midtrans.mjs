import {createHash,timingSafeEqual} from 'node:crypto';
import {fail} from './domain.mjs';

// Metode simulasi yang ditampilkan di nota harus sesuai dengan metode yang tersedia di penyedia.
export function sandboxMethods(amount){
  return ['QRIS','GoPay','BNI',...(amount>=10000?['BCA']:[]),'BRI','Mandiri'];
}

// Waktu Core API tanpa offset memakai WIB. Jam perangkat tidak menentukan status transaksi.
function gatewayExpiry(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value))return;
  const offset=/(?:Z|[+-]\d{2}:\d{2})$/.test(value)?'':'+07:00';
  const time=Date.parse(value.replace(' ','T')+offset);
  if(Number.isFinite(time))return new Date(time).toISOString();
}

export function midtrans(serverKey = '', live = false, send = fetch) {
  if (live) throw new Error('Platform ini hanya mendukung Midtrans Sandbox.');
  const base = 'https://api.sandbox.midtrans.com';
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
    } catch { fail(503,'Status pembayaran belum dapat diperiksa. Coba kembali sebentar lagi.'); }
  }
  return {
    enabled: Boolean(serverKey),
    sandbox: !live,
    signed(body) {
      // Kunci server hanya dipakai oleh backend saat berkomunikasi dengan penyedia pembayaran.
      if (!serverKey || !/^[a-f0-9]{128}$/i.test(body.signature_key||'')) return false;
      const hash=createHash('sha512').update(body.order_id+body.status_code+body.gross_amount+serverKey).digest();
      return timingSafeEqual(hash,Buffer.from(body.signature_key,'hex'));
    },
    async sync(order, allowCreate, callbackUrl) {
      const p=order.payment;
      if (p.status==='Lunas' || p.status==='Kedaluwarsa') return;
      let result=await call(encodeURIComponent(p.reference)+'/status');
      if (!result && allowCreate && !p.transactionId) {
        const type=p.channel || 'qris';
        if(type==='gopay' && !callbackUrl) fail(409,'Buka tautan pembayaran dari HP.');
        result=await call('charge',{payment_type:type,transaction_details:{order_id:p.reference,gross_amount:p.amount},
          ...(type==='echannel'?{echannel:{bill_info1:'Pembayaran',bill_info2:'JINJA Laundry'}}:{}),
          ...(type==='bank_transfer'?{bank_transfer:{bank:p.bank.toLowerCase()}}:{}),
          ...(type==='gopay'?{gopay:{enable_callback:true,callback_url:callbackUrl}}:{})});
      }
      if (!result && !allowCreate && !p.transactionId){
        if(Date.now()-Date.parse(p.issuedAt||order.createdAt)>86400000)p.status='Kedaluwarsa';
        return;
      }
      if (!result) fail(503,'Menunggu transaksi tersedia di gateway.');
      // Cocokkan identitas transaksi sebelum hasil dari penyedia memengaruhi pesanan.
      if (result.order_id!==p.reference || Number(result.gross_amount)!==p.amount ||
          result.currency!=='IDR' || result.payment_type!==(p.channel || 'qris') || !result.transaction_id ||
          (p.transactionId && result.transaction_id!==p.transactionId)) fail(409,'Rincian transaksi gateway tidak cocok.');
      if(p.channel==='echannel'){
        const bill=result.bill_key??p.number, company=result.biller_code??p.companyCode;
        if(!/^\d{5,32}$/.test(bill)||!/^\d{3,16}$/.test(company)||(p.number&&p.number!==bill)||(p.companyCode&&p.companyCode!==company))
          fail(409,'Rincian Mandiri Bill tidak cocok.');
        p.number=bill;p.companyCode=company;
      }
      if(p.channel==='bank_transfer'){
        const va=result.va_numbers?.find(entry=>entry.bank===p.bank.toLowerCase());
        if(va){
          if(!/^\d{5,32}$/.test(va.va_number)||(p.number&&p.number!==va.va_number))fail(409,'Nomor VA tidak cocok.');
          p.number=va.va_number;
        }else if(!p.number||result.va_numbers?.length)fail(409,'VA untuk bank pilihan belum tersedia.');
      }
      p.transactionId=result.transaction_id;
      if (result.transaction_status==='settlement' && (!result.fraud_status || result.fraud_status==='accept')) {
        p.status='Lunas';p.verifiedBy='midtrans';p.verifiedAt=new Date().toISOString();
        if (order.prepaid) order.status=order.delivery?'Siap dijemput':order.acceptedAt?'Diterima':'Menunggu konfirmasi';
        delete p.qr;delete p.qrPayload;delete p.checkoutUrl;
      } else if (['expire','deny','cancel','failure'].includes(result.transaction_status)) {
        p.status='Kedaluwarsa';delete p.qr;delete p.qrPayload;delete p.checkoutUrl;
      } else if (result.transaction_status==='pending') {
        const expiry=gatewayExpiry(result.expiry_time);
        if(expiry)p.expiresAt=expiry;
        if(['bank_transfer','echannel'].includes(p.channel))return;
        if(p.channel==='gopay'){
          const link=result.actions?.find(action=>action.name==='deeplink-redirect')?.url;
          if(link){
            const url=new URL(link);
            if(url.protocol!=='https:'||url.port||url.username||url.password||!['simulator.sandbox.midtrans.com','simulator.midtrans.com'].includes(url.hostname))
              fail(502,'Tautan pembayaran tidak valid.');
            p.checkoutUrl=url.href;
          }
          return;
        }
        if (typeof result.qr_string==='string' && result.qr_string.length>0 && result.qr_string.length<=2048) p.qrPayload=result.qr_string;
        const action=result.actions?.find(a=>a.name==='generate-qr-code-v2') || result.actions?.find(a=>a.name==='generate-qr-code');
        p.qr=action?.url?.startsWith(base+'/')?action.url:p.qr||base+'/v2/qris/'+encodeURIComponent(p.transactionId)+'/qr-code';
      }
    }
  };
}
