// Server menghasilkan HTML yang bisa dibuka dari tautan tanpa memuat aplikasi React.
const money=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
const date=new Intl.DateTimeFormat('id-ID',{dateStyle:'long',timeStyle:'short',timeZone:'Asia/Jakarta'});
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const escape=value=>String(value).replace(/[&<>"']/g,char=>entities[char]);

export function renderReceipt(order){
  const total=order.total??order.estimatedTotal;
  const fee=order.delivery?.fee??0;
  const estimated=order.items.some(item=>item.unit==='kg')&&order.weightStatus!=='approved';
  const paid=order.payment?.status==='Lunas';
  const paymentStatus=paid&&order.payment.sandbox?'Lunas (simulasi)':order.payment?.status??'Belum dibayar';
  const quantity=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2});
  const rows=order.items.map(item=>{
    const qty=order.weightStatus==='approved'?(order.actualQuantities?.[item.serviceId]??item.quantity):item.quantity;
    return `<tr><th scope="row">${escape(item.name)}</th><td>${money.format(item.price)}</td><td>${quantity.format(qty)} ${item.unit==='kg'?'kg':'pcs'}</td><td>${money.format(Math.round(qty*item.price))}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nota · JINJA Laundry</title>
  <style>
    *{box-sizing:border-box}body{margin:0;background:#f2f2ef;color:#171715;font:16px/1.45 Arial,Helvetica,sans-serif}
    main{max-width:780px;margin:32px auto;padding:clamp(20px,6vw,64px);background:white}
    header,.meta,.settlement,footer{display:flex;justify-content:space-between;align-items:flex-start;gap:24px}
    header{align-items:center;border-bottom:2px solid;padding-bottom:24px}h1,p,dl,dd{margin:0}
    h1{font-size:clamp(40px,8vw,72px);line-height:.96;letter-spacing:-.055em;font-weight:750}
    .issuer{text-align:right;overflow-wrap:anywhere}.issuer strong{font-size:clamp(17px,3vw,25px)}.issuer p{font-size:13px}
    .meta{margin:28px 0 36px}.meta>div{min-width:0;flex:1}.meta>div:last-child{text-align:right}
    dt,thead th,.label{font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:.06em}.meta dd{margin-top:5px;overflow-wrap:anywhere}
    table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{text-align:right;padding:12px 9px}
    th:first-child{text-align:left}tbody{background:#f1f1ef}tbody th{font-weight:normal;overflow-wrap:anywhere}
    tbody tr+tr{border-top:1px solid #cececa}td{white-space:nowrap}.settlement{margin-top:24px}
    .totals{min-width:48%}.totals div{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:5px}
    .totals dt{font:inherit;letter-spacing:normal;text-transform:none}.totals dd{font-variant-numeric:tabular-nums}
    .total{border-top:1px solid;padding-top:9px;font-weight:bold}footer{margin-top:46px;border-top:1px solid #c6c6c0;padding-top:12px;font-size:13px}
    @media(max-width:560px){body{background:white;font-size:14px}main{margin:0;padding:28px 16px}.meta{margin:22px 0}.meta dd{font-size:12px}
    td,th{padding:10px 4px}table{font-size:12px}thead th{font-size:10px}.settlement{flex-direction:column;gap:18px}.totals{width:100%}footer{margin-top:28px}}
    a.kembali{display:inline-flex;align-items:center;min-height:44px;margin-bottom:20px;color:#152d52;font-weight:600;text-underline-offset:3px}@media print{a.kembali{display:none}body{background:white}main{margin:0 auto;max-width:none}tr,.settlement{break-inside:avoid}}
  </style></head><body><main><a class="kembali" href="/" referrerpolicy="no-referrer">← Kembali ke JINJA Laundry</a>
    <header><h1 aria-label="Nota pesanan">NOTA</h1><div class="issuer"><strong>${escape(order.shopName)}</strong><img src="/images/jinja-logo.png" width="90" alt="JINJA Laundry"></div></header>
    <dl class="meta"><div><dt>Nomor nota</dt><dd>${escape(order.id)}</dd></div><div><dt>Tanggal pesanan</dt><dd>${date.format(new Date(order.createdAt))} WIB</dd></div></dl>
    <table aria-label="Rincian layanan"><thead><tr><th scope="col">Layanan</th><th scope="col">Harga</th><th scope="col">Jumlah</th><th scope="col">Total</th></tr></thead><tbody>${rows}</tbody></table>
    ${order.voucher?'<p>Tarif promo '+escape(order.voucher)+' (simulasi)</p>':''}
    <section class="settlement"><div><p class="label">Pembayaran</p><strong>${escape(paymentStatus)}</strong>${paid?'<p>Dibayar '+money.format(order.payment.amount)+'</p>':''}</div>
    <dl class="totals">${order.delivery?'<div><dt>Subtotal cucian</dt><dd>'+money.format(total-fee)+'</dd></div><div><dt>Ongkir pulang-pergi</dt><dd>'+money.format(fee)+'</dd></div>':''}
    <div class="total"><dt>${estimated?'Estimasi total':'Total pesanan'}</dt><dd>${money.format(total)}</dd></div>
    ${order.balance?'<div><dt>'+(order.balance.amount<0?'Pengembalian':'Selisih tagihan')+'<br><small>'+(order.balance.closedAt?'Diselesaikan':'Belum diselesaikan')+'</small></dt><dd>'+money.format(Math.abs(order.balance.amount))+'</dd></div>':''}</dl></section>
    <footer><span>${order.delivery?'Jemput &amp; antar':'Antar sendiri'}</span><span>${escape(order.status)}</span></footer>
  </main></body></html>`;
}

export function renderPaymentSuccess(order){
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pembayaran berhasil · JINJA Laundry</title>
  <style>body{margin:0;padding:20px;background:#f5f4ef;color:#17232c;font:16px/1.5 system-ui}main{box-sizing:border-box;max-width:500px;margin:10vh auto;padding:32px;background:white;border:1px solid #d6d9da}h1{line-height:1.15}a{display:inline-block;margin-top:10px;padding:12px 18px;background:#152d52;color:white;border-radius:5px;text-decoration:none;font-weight:650}</style></head>
  <body><main><h1>Selamat, pembayaran berhasil!</h1><p>${escape(order.shopName)} · ${money.format(order.payment.amount)} melalui ${escape(order.payment.bank)} (simulasi).</p><a href="?nota=1">Lihat nota pesanan</a></main></body></html>`;
}

// Simulator menampilkan langkah pembayaran demo di perangkat yang memindai kode.
export function renderSimulator(order,message='',refresh=false){
  const waiting=order.payment.status==='Menunggu transfer';
  return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh&&waiting?'<meta http-equiv="refresh" content="5">':''}<title>Simulasi QRIS · JINJA Laundry</title>
  <style>*{box-sizing:border-box}body{background:#eef2f6;color:#152d52;font:16px/1.5 system-ui;margin:0;padding:20px}main{margin:6vh auto;background:white;border-top:4px solid #152d52;max-width:440px;padding:26px}header{letter-spacing:.18em;font-weight:700}h1{font-size:1.5rem}small{color:#536479}strong{display:block;font-size:2rem;margin:12px 0}button{width:100%;font:inherit;font-weight:650;background:#152d52;color:white;border:0;padding:14px;cursor:pointer}</style>
  <main><header><img src="/images/jinja-logo.png" width="112" alt="JINJA Laundry"></header><h1>Simulasi pembayaran QRIS</h1><p>${escape(order.shopName)}<br><small>${escape(order.id)}</small></p><strong>${money.format(order.payment.amount)}</strong>
  <p>Midtrans Sandbox · simulasi tanpa uang sungguhan.</p><p role="status">${escape(message)}</p>
  ${waiting?'<form id="pay" method="post" enctype="text/plain"><button>Bayar (simulasi)</button></form>':'<p>'+escape(order.payment.status)+'. Buka pesanan untuk membuat tagihan baru.</p>'}</main>
  <script>
    const form=document.getElementById('pay');
    if(form) form.addEventListener('submit',function(){
      const windowName='jinjaPayment'+Date.now();
      const simulator=window.open('',windowName);
      if(!simulator)return;
      form.target=windowName;
      form.querySelector('button').disabled=true;
      document.querySelector('[role=status]').textContent='Konfirmasikan pembayaran di Midtrans Sandbox. Nota akan tampil di HP ini.';
      const receipt=new URL(location.pathname,location.origin);
      receipt.searchParams.set('kembali','1');
      let checking=false;
      async function check(){
        if(checking)return;
        checking=true;
        try{
          const response=await fetch(receipt,{headers:{Accept:'application/json'},cache:'no-store'});
          const result=await response.json();
          if(result.status==='Lunas'){
            clearInterval(timer);
            simulator.close();
            location.replace(receipt);
          }else if(simulator.closed){
            clearInterval(timer);
            form.querySelector('button').disabled=false;
            document.querySelector('[role=status]').textContent='Pembayaran belum terkonfirmasi. Tekan Bayar untuk melanjutkan.';
            window.removeEventListener('focus',check);
          }
        }catch{}finally{checking=false}
      }
      const timer=setInterval(check,2500);
      window.addEventListener('focus',check);
    });
  </script></html>`;
}
