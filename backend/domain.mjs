import {duration, deadline, steps} from './fulfillment.mjs';
// Aturan bisnis pesanan. Latihan perubahan tarif atau berat bisa diuji lewat api.test.mjs setelah mengubah batas di sini.
import { createHash, randomUUID } from 'node:crypto';

// Hentikan alur dengan kode HTTP dan pesan yang akan diteruskan ke pengguna.
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

// Simpan nomor HP Indonesia sebagai teks agar nol di depan tetap utuh.
export function mobileNumber(value,field='nomor telepon'){
  const phone=cleanText(value,field,24);
  const digits=phone.replace(/[ ()-]/g,'').replace(/^\+?628/,'08');
  if(!/^08[0-9]{6,13}$/.test(digits))fail(422,'Isi '+field+' dengan awalan 08, 628, atau +628.');
  return digits;
}

export function cleanText(value, field, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(422, 'Periksa isian ' + field + '.');
  }
  return value.trim();
}

// Harga memakai rupiah utuh. Satuan menentukan apakah jumlah boleh pecahan.
export function checkedService(body, id) {
  if (!['kg', 'pcs'].includes(body.unit)) fail(422, 'Pilih satuan kg atau pcs.');
  if (!Number.isSafeInteger(body.price) || body.price <= 0 || body.price > 10000000) {
    fail(422, 'Tarif harus berupa angka bulat antara Rp1 dan Rp10.000.000.');
  }
  if (typeof body.available !== 'boolean') fail(422, 'Periksa ketersediaan layanan.');
  const span=duration(body.eta);
  if(!span)fail(422,'Gunakan estimasi seperti 30 menit, 6 jam atau 1–2 hari.');
  return { id, duration:span, name: cleanText(body.name, 'nama layanan'), unit: body.unit, price: body.price,
    eta: cleanText(body.eta, 'estimasi pengerjaan', 60), available: body.available };
}

// Foto datang sebagai data URL. Ukuran diperiksa setelah base64 diubah menjadi byte.
export function readPhoto(input) {
  if (typeof input !== 'string') fail(422, 'Pilih foto JPG, PNG, atau WebP.');
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input);
  if (!match) fail(422, 'Pilih foto JPG, PNG, atau WebP.');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 2 * 1024 * 1024) fail(413, 'Ukuran foto maksimal 2 MB.');
  // Bandingkan penanda awal berkas dengan format yang dilaporkan pengunggah.
  const valid = {
    png: bytes.length > 44 && bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a'
      && bytes.toString('ascii', 12, 16) === 'IHDR' && bytes.subarray(-8,-4).toString('ascii') === 'IEND',
    jpeg: bytes.length > 16 && bytes.subarray(0,3).toString('hex') === 'ffd8ff'
      && bytes.subarray(-2).toString('hex') === 'ffd9',
    webp: bytes.length > 20 && bytes.toString('ascii', 0, 4) === 'RIFF'
      && bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length
      && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16)),
  };
  if (!valid[match[1]]) fail(422, 'Berkas foto tidak dapat dibaca.');
  return { mime: 'image/' + match[1], bytes, digest: createHash('sha256').update(bytes).digest('hex') };
}

// Saat mengubah batas jumlah, uji tepat di batas dan sedikit di atasnya, termasuk saat penimbangan ulang.
function quantity(value, unit) {
  if (!Number.isFinite(value) || value <= 0 || value > 1000) fail(422, 'Jumlah harus lebih dari nol dan maksimal 1.000.');
  // Selimut dihitung per potong sehingga 1,5 potong ditolak. Berat 1,5 kg sah.
  if (unit === 'pcs' && !Number.isInteger(value)) fail(422, 'Jumlah satuan harus bilangan bulat.');
  // Kalikan 100 untuk memeriksa dua angka desimal. Toleransi kecil menghindari galat pecahan JavaScript.
  if (Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) fail(422, 'Berat maksimal dua angka desimal.');
  return value;
}

// Periksa waktu terhadap jam server agar jadwal yang sudah lewat tidak diterima.
function scheduledTime(value) {
  const date=new Date(value);
  if (typeof value!=='string' || !Number.isFinite(date.getTime()) || date.getTime()<=Date.now()) fail(422,'Pilih jadwal yang masih akan datang.');
  return date.toISOString();
}

// Bentuk objek pesanan dari pelanggan yang login, katalog toko, dan isi permintaan.
export function makeOrder(user, shop, body) {
  if (!shop.active) fail(409, 'Toko sedang nonaktif.');
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) fail(422, 'Pilih layanan terlebih dahulu.');
  // Set menyimpan id yang sudah diproses agar layanan yang sama tidak dihitung dua kali.
  const seen = new Set();
  const items = body.items.map(item => {
    const service = shop.services.find(s => s.id === item?.serviceId);
    if (!service?.available) fail(409, 'Layanan ini tidak tersedia di toko yang dipilih.');
    if (seen.has(service.id)) fail(422, 'Gabungkan jumlah untuk layanan yang sama.');
    seen.add(service.id);
    return { serviceId: service.id, name: service.name, unit: service.unit, price: service.price,eta:service.eta,duration:duration(service.eta),
      quantity: quantity(item.quantity, service.unit) };
  });
  const phone=body.reservation?mobileNumber(body.reservation.phone):undefined;
  const method=body.method ?? 'dropoff';
  if (!['dropoff','pickup'].includes(method)) fail(422,'Metode penyerahan tidak valid.');
  let delivery;
  // Penjemputan memerlukan area yang dilayani toko. Pelanggan yang mengantar sendiri melewati cabang ini.
  if (method==='pickup') {
    if (!shop.delivery) fail(409,'Toko tidak menyediakan antar-jemput.');
    if (!body.reservation) fail(422,'Kontak pemesan diperlukan.');
    const areas=shop.delivery.area.split(/[,;]/).map(area=>area.trim()).filter(Boolean);
    const area=body.area || (areas.length===1 ? areas[0] : null);
    if (!areas.includes(area)) fail(422,'Pilih area penjemputan yang dilayani toko.');
    delivery={area,fee:shop.delivery.fee,address:cleanText(body.address,'alamat antar-jemput',300),pickupAt:scheduledTime(body.pickupAt)};
    // Pin opsional. Jika dikirim, koordinatnya tetap harus valid.
    if(body.pin!=null){
      const {lat,lng}=body.pin;
      if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180) fail(422,'Titik peta tidak valid.');
      delivery.pin={lat,lng};
    }
  }
  // Bulatkan subtotal per layanan, jumlahkan, lalu tambahkan ongkir satu kali. Cocokkan rumus dengan Reservation.tsx.
  const estimatedTotal = (delivery?.fee ?? 0) + items.reduce((n, i) => n + Math.round(i.price * i.quantity), 0);
  if (estimatedTotal<=0) fail(422,'Total pesanan harus minimal satu rupiah.');
  const calendar=shop.delivery?{start:shop.delivery.start,end:shop.delivery.end,holidays:shop.delivery.holidays}:{};
  return { method, delivery, calendar, id: 'JL-' + randomUUID().toUpperCase(), shopId: shop.id, shopName: shop.name,
    reservation: body.reservation ? { contact: cleanText(body.reservation.contact,'nama pemesan',80), phone, note: String(body.reservation.note || '').slice(0,500) } : undefined,
    customerName: user.name, customerId: user.id, createdAt: new Date().toISOString(), items, estimatedTotal,
    total: estimatedTotal, status: 'Menunggu konfirmasi', reason: '', actualQuantities: {},
    weightStatus: 'none', proposedTotal: null };
}

// Jadwal semula tetap memakai slot sampai pihak lain menyetujui pengganti yang masih tersedia.
export async function changeVisit(order,user,body,check){
  const d=order.delivery;
  if(!d||order.payment?.status!=='Lunas'||!['Siap dijemput','Terjadwal diantar'].includes(order.status))
    fail(409,'Jadwal hanya dapat diubah setelah lunas dan sebelum kurir berangkat.');
  const key=order.status==='Siap dijemput'?'pickupAt':'returnAt';
  const label=key==='pickupAt'?'jemput':'antar';
  const stamp=value=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB';
  const proposal=d.proposal;
  if(body.action==='propose-visit'){
    if(proposal||body.previous!==d[key])fail(409,'Jadwal telah berubah. Perbarui pesanan.');
    const at=scheduledTime(body.scheduledAt);
    if(Date.parse(at)===Date.parse(d[key]))fail(422,'Pilih jam yang berbeda.');
    await check(at);
    d.proposal={id:randomUUID(),by:user.role,at};
    return 'Usulan jadwal '+label+' · '+stamp(d[key])+' → '+stamp(at);
  }
  if(!proposal||proposal.id!==body.proposalId)fail(409,'Usulan jadwal sudah berubah.');
  if(body.action==='withdraw-visit'){
    if(proposal.by!==user.role)fail(403,'Hanya pengusul yang dapat menarik jadwal baru.');
  }else if(proposal.by===user.role)fail(403,'Tunggu keputusan pihak lain atas usulan ini.');
  if(body.action==='approve-visit'){
    await check(proposal.at);
    d[key]=proposal.at;
    if(d.assignedId){
      const visit=key==='pickupAt'?'pickup':'return';
      delete d[visit+'Courier'];
      delete d[visit+'CourierPhone'];
    }
    delete d.assignedId;
    delete d.arrivedAt;
    delete d.position;
  }
  delete d.proposal;
  const decision=body.action==='approve-visit'?'disetujui':body.action==='withdraw-visit'?'ditarik':'ditolak';
  return 'Usulan jadwal '+label+' '+decision+' · '+stamp(proposal.at);
}

// Setiap case mengatur perpindahan status yang sah dan mengubah objek order yang nanti disimpan API.
export function changeOrder(order, user, body) {
  // Periksa peran sekaligus kepemilikan. Mitra A tidak boleh memproses pesanan milik toko B.
  const customerAction = ['approve', 'decline', 'confirm-completion'].includes(body.action);
  if (customerAction && (user.role !== 'customer' || order.customerId !== user.id)) fail(403, 'Akses ditolak.');
  if (!customerAction && (user.role !== 'partner' || order.shopId !== user.shopId)) fail(403, 'Akses ditolak.');
  const invalid = () => fail(409, 'Tindakan ini tidak tersedia untuk status pesanan saat ini.');
  const kgLines = order.items.filter(i => i.unit === 'kg');
  switch (body.action) {
    // Penerimaan di toko dan penjemputan mempunyai urutan serah terima yang berbeda.
    case 'intake':
      if(order.status!=='Diterima' || order.intake)invalid();
      if(!Number.isInteger(body.bags)||body.bags<1||body.bags>1000)fail(422,'Periksa jumlah kantong.');
      order.dueAt=deadline(order.items,new Date().toISOString(),order.calendar);
      order.intake={bags:body.bags,by:user.id,condition:cleanText(body.condition,'kondisi awal cucian',400),label:cleanText(body.label,'label kantong',100),at:new Date().toISOString()};
      break;
    case 'delivery-failed':
      if(!order.delivery||!['Dalam pengantaran','Dalam penjemputan'].includes(order.status))invalid();
      order.delivery.lastIncident=cleanText(body.note,'alasan kunjungan gagal',300);
      order.status=order.status==='Dalam pengantaran'?'Siap diantar':'Siap dijemput';
      break;
    case 'reschedule-pickup':
      if(!order.delivery||order.status!=='Menunggu pembayaran')invalid();
      order.delivery.pickupAt=scheduledTime(body.scheduledAt);
      order.delivery.pickupCourier=cleanText(body.courier,'nama kurir',80);
      if(body.courierPhone!==undefined)order.delivery.pickupCourierPhone=mobileNumber(body.courierPhone,'nomor HP kurir');
      else delete order.delivery.pickupCourierPhone;
      break;
    // Konfirmasi jadwal mendahului keberangkatan petugas dan penerimaan cucian.
    case 'confirm-pickup':
      if (!order.delivery || order.status!=='Menunggu jadwal') invalid();
      order.delivery.pickupAt=scheduledTime(body.scheduledAt);
      order.delivery.pickupCourier=cleanText(body.courier,'nama kurir',80);
      if(body.courierPhone!==undefined)order.delivery.pickupCourierPhone=mobileNumber(body.courierPhone,'nomor HP kurir');
      else delete order.delivery.pickupCourierPhone;
      order.status='Menunggu pembayaran';
      break;
    case 'pickup-dispatch':
      if(order.delivery?.proposal)fail(409,'Selesaikan usulan jadwal sebelum berangkat.');
      if (!order.delivery || order.status!=='Siap dijemput') invalid();
      order.status='Dalam penjemputan';
      break;
    case 'pickup-received':
      if (!order.delivery || order.status!=='Dalam penjemputan') invalid();
      order.status='Diterima';
      break;
    // Perjalanan pulang mempunyai jadwal sendiri, terpisah dari waktu jemput awal.
    case 'schedule-return':
      if (!order.delivery || order.status!=='Siap diantar') invalid();
      order.delivery.returnCourier=cleanText(body.courier,'nama kurir',80);
      if(body.courierPhone!==undefined)order.delivery.returnCourierPhone=mobileNumber(body.courierPhone,'nomor HP kurir');
      else delete order.delivery.returnCourierPhone;
      order.delivery.returnAt=scheduledTime(body.scheduledAt);
      order.status='Terjadwal diantar';
      break;
    case 'return-dispatch':
      if(order.delivery?.proposal)fail(409,'Selesaikan usulan jadwal sebelum berangkat.');
      if (!order.delivery || order.status!=='Terjadwal diantar') invalid();
      order.status='Dalam pengantaran';
      break;
    case 'accept':
      if (order.status !== 'Menunggu konfirmasi') invalid();
      if(order.prepaid&&!order.delivery&&!order.payment){
        order.acceptedAt=new Date().toISOString();
        order.status='Menunggu pembayaran';
        break;
      }
      order.status = 'Diterima';
      break;
    case 'reject':
      if (order.status !== 'Menunggu jadwal' && order.status !== 'Menunggu konfirmasi' && !(order.status === 'Diterima' && order.weightStatus === 'declined')) invalid();
      order.status = 'Ditolak';
      order.reason = cleanText(body.reason, 'alasan penolakan', 500);
      break;
    // Hanya baris kiloan yang ditimbang. Uji perubahan 2 kg menjadi 3 kg sambil mempertahankan item satuan.
    case 'weigh': {
      if (order.weightStatus === 'approved' || order.weightStatus === 'pending') invalid();
      if (order.status !== 'Diterima' || !kgLines.length) invalid();
      const weights = body.actualQuantities;
      if (!weights || Object.keys(weights).length !== kgLines.length) fail(422, 'Isi berat aktual untuk setiap layanan kiloan.');
      order.actualQuantities = Object.fromEntries(kgLines.map(i => [i.serviceId, quantity(weights[i.serviceId], 'kg')]));
      if(order.weighedAt)(order.weightHistory??=[]).push({at:order.weighedAt,total:order.proposedTotal,decision:order.weightStatus});
      order.weighedAt=new Date().toISOString();
      order.proposedTotal = (order.delivery?.fee ?? 0) + order.items.reduce((n, i) =>
        n + Math.round(i.price * (i.unit === 'kg' ? order.actualQuantities[i.serviceId] : i.quantity)), 0);
      order.weightStatus = order.proposedTotal === order.estimatedTotal ? 'approved' : 'pending';
      order.total = order.estimatedTotal;
      break;
    }
    // Keputusan pelanggan atas biaya baru menentukan apakah pesanan dapat dilanjutkan.
    case 'approve':
    case 'decline':
      if (order.status !== 'Diterima' || order.weightStatus !== 'pending') invalid();
      if (body.proposedTotal !== order.proposedTotal) {
        fail(409, 'Total usulan sudah berubah. Periksa kembali rincian pesanan.');
      }
      order.weightStatus = body.action === 'approve' ? 'approved' : 'declined';
      if (order.weightStatus === 'approved') order.total = order.proposedTotal;
      break;
    case 'revise-target': {
      if(!['Diterima','Diproses'].includes(order.status)||!order.intake)invalid();
      const dueAt=scheduledTime(body.dueAt);
      const reason=cleanText(body.reason,'alasan perubahan estimasi',240);
      (order.targetHistory??=[]).push({previous:order.dueAt,dueAt,reason,at:new Date().toISOString()});
      order.dueAt=dueAt;
      break;
    }
    case 'stage': {
      if(order.status!=='Diproses'||!steps.includes(body.step))invalid();
      const history=order.production??=[];
      if(history.at(-1)?.step===body.step)invalid();
      history.push({step:body.step,at:new Date().toISOString(),by:user.id,
        rack:body.rack?cleanText(body.rack,'rak',60):undefined,
        machine:body.machine?cleanText(body.machine,'mesin',60):undefined});
      break;
    }
    case 'process':
      if(!order.intake)fail(409,'Catat penerimaan kantong terlebih dahulu.');
      if (order.status !== 'Diterima' || (kgLines.length && order.weightStatus !== 'approved')) invalid();
      order.status = 'Diproses';
      order.dueAt??=deadline(order.items,order.intake.at,order.calendar);
      break;
    // Pisahkan penyerahan oleh toko dari konfirmasi penerimaan oleh pelanggan.
    case 'handover':
      if (order.status !== (order.delivery?'Dalam pengantaran':'Siap diambil')) invalid();
      if(order.intake&&body.bags!==order.intake.bags)fail(409,'Jumlah kantong belum sesuai penerimaan.');
      if(order.intake){
        const {bagCodes}=body;
        if(!Array.isArray(bagCodes)||bagCodes.length!==order.intake.bags)
          fail(409,'Periksa semua QR kantong sebelum serah terima.');
        const codes=new Set(bagCodes);
        for(let i=1;i<=order.intake.bags;i++){
          if(!codes.has(order.id+'-'+i))fail(409,'Kode kantong tidak lengkap atau bukan milik pesanan ini.');
        }
        order.bagsVerified=bagCodes.length;
      }
      order.disputeUntil=new Date(Date.now()+86400000).toISOString();
      order.status='Sudah diserahkan';
      order.handedAt=new Date().toISOString();
      order.handedBy=user.id;
      break;
    case 'confirm-completion':
      if (order.status !== 'Sudah diserahkan') invalid();
      order.status='Selesai';
      order.confirmedAt=new Date().toISOString();
      break;
    case 'finish':
      if (order.status !== 'Diproses') invalid();
      order.status = order.delivery?'Siap diantar':'Siap diambil';
      order.readyAt=new Date().toISOString();
      break;
    default:
      fail(422, 'Tindakan pesanan tidak dikenal.');
  }
  return order;
}
