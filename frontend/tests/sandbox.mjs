import {midtrans} from '../../backend/midtrans.mjs';

// Simpan transaksi sementara untuk meniru balasan layanan pembayaran selama pengujian.
const transactions=new Map();
export const gateway=midtrans('test-only',false,async (url,options)=>{
  let entry;
  if(url.endsWith('/charge')){
    const body=JSON.parse(options.body);
    const reference=body.transaction_details.order_id;
    entry={...body.transaction_details,callback:body.gopay.callback_url,payment_type:'gopay',currency:'IDR',transaction_id:reference,
      expiry_time:new Date(Date.now()+15*60000).toISOString(),transaction_status:'pending',actions:[{name:'deeplink-redirect',url:'https://simulator.sandbox.midtrans.com/test/'+reference}]};
    transactions.set(reference,entry);
  }else entry=transactions.get(new URL(url).pathname.split('/')[2]);
  if(entry?.transaction_status==='pending'&&Date.parse(entry.expiry_time)<=Date.now())entry.transaction_status='expire';
  return Response.json(entry?{...entry,status_code:'200'}:{status_code:'404'});
});

// Gunakan konteks browser ponsel agar pemindaian tidak bergantung pada sesi komputer.
export async function sandboxOnPhone(context){
  // Playwright does not intercept the second request of an HTTP redirect chain.
  // Check the real response, then start a fresh navigation to the mocked provider.
  await context.route('**/api/simulasi-qris/**',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const response=await route.fetch({maxRedirects:0});
    const destination=response.headers().location;
    if(response.status()!==303 || !destination?.startsWith('https://simulator.sandbox.midtrans.com/test/'))
      throw new Error('Pengalihan ke simulator gagal ('+response.status()+')');
    await route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(destination)+')</script>'});
  });
  await context.route('https://simulator.sandbox.midtrans.com/test/**',async route=>{
    const entry=transactions.get(new URL(route.request().url()).pathname.split('/').pop());
    if(!entry)throw new Error('Tagihan sandbox uji tidak ditemukan');
    if(route.request().method()==='POST'){
      entry.transaction_status='settlement';
      await route.fulfill({status:303,headers:{location:entry.callback}});
    }else await route.fulfill({contentType:'text/html',body:'<form method="post"><button>Konfirmasi di sandbox</button></form>'});
  });
}

// Mode presentasi manual menyelesaikan transaksi lokal setelah tombol bayar ditekan.
export const presentationGateway={
  ...gateway,
  async sync(order,allowCreate,callbackUrl){
    await gateway.sync(order,allowCreate,callbackUrl);
    if(allowCreate && callbackUrl && order.payment.checkoutUrl){
      const entry=transactions.get(order.payment.reference);
      if(!entry||entry.callback!==callbackUrl)throw new Error('Tagihan lokal tidak ditemukan.');
      entry.transaction_status='settlement';
      await gateway.sync(order,false);
    }
  }
};
