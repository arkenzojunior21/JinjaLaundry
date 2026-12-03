import { createHash, randomUUID } from 'node:crypto';

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function cleanText(value, field, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    fail(422, 'Periksa isian ' + field + '.');
  }
  return value.trim();
}

export function checkedService(body, id) {
  if (!['kg', 'pcs'].includes(body.unit)) fail(422, 'Pilih satuan kg atau pcs.');
  if (!Number.isSafeInteger(body.price) || body.price <= 0 || body.price > 10000000) {
    fail(422, 'Tarif harus berupa angka bulat antara Rp1 dan Rp10.000.000.');
  }
  if (typeof body.available !== 'boolean') fail(422, 'Periksa ketersediaan layanan.');
  return { id, name: cleanText(body.name, 'nama layanan'), unit: body.unit, price: body.price,
    eta: cleanText(body.eta, 'estimasi pengerjaan', 60), available: body.available };
}

export function readPhoto(input) {
  if (typeof input !== 'string') fail(422, 'Pilih foto JPG, PNG, atau WebP.');
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input);
  if (!match) fail(422, 'Pilih foto JPG, PNG, atau WebP.');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 2 * 1024 * 1024) fail(413, 'Ukuran foto maksimal 2 MB.');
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

function quantity(value, unit) {
  if (!Number.isFinite(value) || value <= 0 || value > 1000) fail(422, 'Jumlah harus lebih dari nol dan maksimal 1.000.');
  if (unit === 'pcs' && !Number.isInteger(value)) fail(422, 'Jumlah satuan harus bilangan bulat.');
  if (Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) fail(422, 'Berat maksimal dua angka desimal.');
  return value;
}

export function makeOrder(user, shop, body) {
  if (!shop.active) fail(409, 'Toko sedang nonaktif.');
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) fail(422, 'Pilih layanan terlebih dahulu.');
  const seen = new Set();
  const items = body.items.map(item => {
    const service = shop.services.find(s => s.id === item?.serviceId);
    if (!service?.available) fail(409, 'Layanan ini tidak tersedia di toko yang dipilih.');
    if (seen.has(service.id)) fail(422, 'Gabungkan jumlah untuk layanan yang sama.');
    seen.add(service.id);
    return { serviceId: service.id, name: service.name, unit: service.unit, price: service.price,
      quantity: quantity(item.quantity, service.unit) };
  });
  if (body.reservation && !/^[+]?\d{8,18}$/.test(body.reservation.phone || '')) fail(422,'Nomor telepon tidak valid.');
  const estimatedTotal = items.reduce((n, i) => n + Math.round(i.price * i.quantity), 0);
  return { id: 'JL-' + randomUUID().slice(0, 13).toUpperCase(), shopId: shop.id, shopName: shop.name,
    reservation: body.reservation ? { contact: cleanText(body.reservation.contact,'nama pemesan',80), phone: cleanText(body.reservation.phone,'telepon',24), note: String(body.reservation.note || '').slice(0,500) } : undefined,
    customerName: user.name, customerId: user.id, createdAt: new Date().toISOString(), items, estimatedTotal,
    total: estimatedTotal, status: 'Menunggu konfirmasi', reason: '', actualQuantities: {},
    weightStatus: 'none', proposedTotal: null };
}

export function changeOrder(order, user, body) {
  const customerAction = ['approve', 'decline'].includes(body.action);
  if (customerAction && (user.role !== 'customer' || order.customerId !== user.id)) fail(403, 'Akses ditolak.');
  if (!customerAction && (user.role !== 'partner' || order.shopId !== user.shopId)) fail(403, 'Akses ditolak.');
  const invalid = () => fail(409, 'Tindakan ini tidak tersedia untuk status pesanan saat ini.');
  const kgLines = order.items.filter(i => i.unit === 'kg');
  switch (body.action) {
    case 'accept':
      if (order.status !== 'Menunggu konfirmasi') invalid();
      order.status = 'Diterima';
      break;
    case 'reject':
      if (order.status !== 'Menunggu konfirmasi' && !(order.status === 'Diterima' && order.weightStatus === 'declined')) invalid();
      order.status = 'Ditolak';
      order.reason = cleanText(body.reason, 'alasan penolakan', 500);
      break;
    case 'weigh': {
      if (order.weightStatus === 'approved' || order.weightStatus === 'pending') invalid();
      if (order.status !== 'Diterima' || !kgLines.length) invalid();
      const weights = body.actualQuantities;
      if (!weights || Object.keys(weights).length !== kgLines.length) fail(422, 'Isi berat aktual untuk setiap layanan kiloan.');
      order.actualQuantities = Object.fromEntries(kgLines.map(i => [i.serviceId, quantity(weights[i.serviceId], 'kg')]));
      order.proposedTotal = order.items.reduce((n, i) =>
        n + Math.round(i.price * (i.unit === 'kg' ? order.actualQuantities[i.serviceId] : i.quantity)), 0);
      order.weightStatus = order.proposedTotal === order.estimatedTotal ? 'approved' : 'pending';
      order.total = order.estimatedTotal;
      break;
    }
    case 'approve':
    case 'decline':
      if (order.status !== 'Diterima' || order.weightStatus !== 'pending') invalid();
      if (body.proposedTotal !== order.proposedTotal) {
        fail(409, 'Total usulan sudah berubah. Periksa kembali rincian pesanan.');
      }
      order.weightStatus = body.action === 'approve' ? 'approved' : 'declined';
      if (order.weightStatus === 'approved') order.total = order.proposedTotal;
      break;
    case 'process':
      if (order.status !== 'Diterima' || (kgLines.length && order.weightStatus !== 'approved')) invalid();
      order.status = 'Diproses';
      break;
    case 'handover':
      if (order.status !== 'Siap diambil') invalid();
      order.status='Sudah diserahkan';
      order.handedAt=new Date().toISOString();
      order.handedBy=user.id;
      break;
    case 'finish':
      if (order.status !== 'Diproses') invalid();
      order.status = 'Siap diambil';
      order.readyAt=new Date().toISOString();
      break;
    default:
      fail(422, 'Tindakan pesanan tidak dikenal.');
  }
  return order;
}
