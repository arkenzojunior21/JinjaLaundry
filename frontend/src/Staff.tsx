import {OrderDetails} from './OrderDetails';
import type {Balance,Payout,Delivery,DeliveryOption} from './api';
import {DeliveryInfo,wibInput} from './DeliveryInfo';
import {SalesReport} from './SalesReport';
import {banks,TransferDetails,type Payment,type Destination} from './Banks';
import { Truck, PackageCheck, ChevronDown, Store, ReceiptText, ClipboardList, Scale, Tags, History, ChartNoAxesColumn, ArrowUpRight} from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import "./staff.css";

type User = { role: string;scopes?:string[]; shopId?: string | null; name?: string; id?: string };
type Service = { id: string; name: string; unit: "kg" | "pcs"; price: number; eta: string; available: boolean };
type Shop = { pendingReview?:boolean; delivery?:DeliveryOption; automaticQris?:boolean; qris?:string; accounts?:Destination[];
  id: string; name: string; area: string; address: string; hours: string; photo: string;
  active: boolean; services: Service[];
};
type Line = { serviceId: string; name: string; unit: "kg" | "pcs"; price: number; quantity: number };
type Order = {priorRefunds?:number;dueAt?:string;intake?:{bags:number;label:string;condition:string}; support?:{open:boolean}; delivery?:Delivery; balance?:Balance;payout?:Payout; prepaid?:boolean; payment?:Payment;reservation?:{contact:string;phone:string;note:string};
  id: string; shopId: string; shopName: string; customerName: string; status: string; createdAt: string;
  items: Line[]; estimatedTotal: number; total: number; reason: string;
  weightStatus: "none" | "pending" | "approved" | "declined"; actualQuantities: Record<string, number>;
  proposedTotal: number | null;
};
type Totals={shop_id:string;total:number;completed:number;waiting:number;confirmation:number;weighing:number;payable:number;gross:number;paid:number};
type Mutation = (path: string, method: "POST" | "PATCH" | "PUT", data: object, message: string) => Promise<boolean>;
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(value);
const unitLabel = (unit: string) => unit === "pcs" ? "buah" : "kg";
const closedStatuses = ["Selesai", "Sudah diserahkan", "Dibatalkan", "Ditolak"];
function payoutState(order: Order) {
  if (order.payout && order.payout.amount>=order.payout.gross) return "Sudah ditransfer";
  if(order.support?.open)return "Belum memenuhi syarat";
  if (["Selesai","Sudah diserahkan"].includes(order.status) && (!order.balance || order.balance.closedAt)
    && (order.payment?.amount ?? 0) + (order.priorRefunds||0) + Math.min(0, order.balance?.amount ?? 0) > 0) return "Siap dicairkan";
  return "Belum memenuhi syarat";
}
const dateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const messageOf = (error: unknown) => error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.";

async function request<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch("/api" + path, {
    method, credentials: "same-origin",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
  });
  const result = await response.json();
  if(response.status===401) window.dispatchEvent(new Event('jinja-session-expired'));
  if (!response.ok) throw new Error(result.error || result.message || "Permintaan belum berhasil.");
  return result as T;
}

type ActivityEntry={id:string;occurred_at:string;username:string;shop:string;order_id:string|null;description:string};
function ActivityLog(){
  const [pages,setPages]=useState<ActivityEntry[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [cursor,setCursor]=useState<string>('');
  const [attempt,setAttempt]=useState(0);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setBusy(true);setError('');
    request<{entries:ActivityEntry[];next:string|null}>('/activity'+(cursor?'?before='+cursor:''))
      .then(result=>{
        if(active){setPages(prev=>cursor?[...prev,...result.entries]:result.entries);setNext(result.next)}
      })
      .catch(e=>{if(active)setError(messageOf(e))})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[cursor,attempt]);
  return <section className="staff-column"><h2>Log aktivitas</h2>
    {pages.map(row=><article className="staff-card" key={row.id}>
      <strong>{row.description}</strong><p>{row.shop} · {row.username}{row.order_id && ' · '+row.order_id}</p>
      <small>{dateFormat.format(new Date(row.occurred_at))} WIB</small>
    </article>)}
    {busy&&<p role="status">Memuat aktivitas…</p>}
    {error?<p role="alert">{error} <button onClick={()=>setAttempt(n=>n+1)}>Coba lagi</button></p>:
      !busy&&(next?<button onClick={()=>setCursor(next)}>Lihat aktivitas sebelumnya</button>:!pages.length&&<p>Belum ada perubahan rekening, QRIS, status toko, atau verifikasi pembayaran yang tercatat.</p>)}
  </section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="staff-field">{label}{children}</label>;
}
function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <div className="staff-empty"><h3>{title}</h3><p>{children}</p></div>;
}
function Badge({ value }: { value: string }) {
  const tone = ["Nonaktif", "Ditolak"].includes(value) ? "off" : value === "Menunggu konfirmasi" ? "queue" : "on";
  return <span className="staff-status" data-tone={tone}>{value}</span>;
}

function DeliverySettings({shop,save,busy}:{shop:Shop;save:Mutation;busy:boolean}) {
  const [enabled,setEnabled]=useState(!!shop.delivery);
  return <form className="staff-card staff-form" onSubmit={event=>{
    event.preventDefault();
    const values=new FormData(event.currentTarget);
    void save('/shops/'+shop.id,'PATCH',{delivery:enabled?{area:values.get('area'),fee:Number(values.get('fee')),start:Number(values.get('start')),end:Number(values.get('end')),capacity:Number(values.get('capacity')),holidays:values.get('holidays')}:null},'Pengaturan antar-jemput tersimpan.');
  }}>
    <h3>Jemput &amp; antar oleh toko</h3>
    <label><input type="checkbox" checked={enabled} onChange={event=>setEnabled(event.target.checked)}/> Tersedia untuk pesanan baru</label>
    {enabled&&<div className="staff-grid">
      <Field label="Area layanan"><input name="area" required maxLength={160} defaultValue={shop.delivery?.area}/></Field>
      <Field label="Jam mulai (WIB)"><input type="number" name="start" min="0" max="23" defaultValue={shop.delivery?.start??8} required/></Field>
      <Field label="Jam tutup (WIB)"><input type="number" name="end" min="1" max="24" defaultValue={shop.delivery?.end??18} required/></Field>
      <Field label="Kapasitas kunjungan per jam"><input type="number" name="capacity" min="1" max="1000" defaultValue={shop.delivery?.capacity??4} required/></Field>
      <Field label="Tanggal libur (YYYY-MM-DD, pisahkan dengan koma)"><input name="holidays" maxLength={1500} defaultValue={shop.delivery?.holidays}/></Field>
      <Field label="Ongkir pulang-pergi (Rp)"><input type="number" name="fee" required min={0} max={1000000} defaultValue={shop.delivery?.fee}/></Field>
    </div>}
    <button disabled={busy}>Simpan pengaturan antar-jemput</button>
  </form>;
}

function ShopProfile({ shop, save, busy }: { shop: Shop; save: Mutation; busy: boolean }) {
  const [draft, setDraft] = useState({ name: shop.name, area: shop.area, address: shop.address, hours: shop.hours });
  const [candidate, setCandidate] = useState("");
  const [error, setError] = useState("");
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const generation = useRef(0);

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    const token = ++generation.current;
    setCandidate(""); setError(""); setLoadingPhoto(false);
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 2 * 1024 * 1024) {
      setError("Pilih gambar JPG, PNG, atau WebP berukuran maksimal 2 MB.");
      event.target.value = "";
      return;
    }
    setLoadingPhoto(true);
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
        reader.readAsDataURL(selected);
      });
      const img = new Image();
      img.src = url;
      await img.decode();
      if (token === generation.current) setCandidate(url);
    } catch {
      if (token === generation.current) setError("Gambar tidak dapat dibaca. Pilih berkas lain.");
    } finally {
      if (token === generation.current) setLoadingPhoto(false);
    }
  }
  async function submitPhoto(event: FormEvent) {
    event.preventDefault();
    if (!candidate) return;
    if (await save("/shops/" + shop.id, "PATCH", { photo: candidate }, "Foto sampul toko sudah diperbarui.")) {
      setCandidate("");
      if (file.current) file.current.value = "";
    }
  }
  return <div className="staff-column">
    <div className="staff-heading"><h2>Toko saya</h2><Badge value={shop.active ? "Aktif" : shop.pendingReview?"Menunggu pemeriksaan":"Nonaktif"} /></div>
    {shop.pendingReview&&<p>Lengkapi layanan, tarif, dan tujuan pembayaran. Admin akan memeriksa identitas toko dan rekening sebelum membuka pemesanan.</p>}
    <DeliverySettings shop={shop} save={save} busy={busy}/>
    <form className="staff-form staff-card" onSubmit={submitPhoto}>
      <h3>Foto sampul</h3>
      <div className="staff-pending-photo"><img className="staff-photo" src={candidate || shop.photo}
        alt={candidate ? "Pratinjau foto baru" : "Foto sampul " + shop.name} />
        {candidate && <span className="staff-status">Pratinjau</span>}</div>
      <Field label="Pilih foto baru"><input type="file" ref={file} accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} disabled={busy}/></Field>
      <p className="staff-muted">JPG, PNG, atau WebP hingga 2 MB. Foto ini muncul di daftar, peta, dan halaman toko.</p>
      {error && <p role="alert" className="staff-notice">{error}</p>}
      <div className="staff-actions"><button className="staff-primary" disabled={busy || !candidate || loadingPhoto}>
        {loadingPhoto ? "Membaca foto…" : "Simpan foto"}</button>
        {candidate && <button type="button" className="staff-secondary" disabled={busy} onClick={() => {
          setCandidate(""); if (file.current) file.current.value = "";
        }}>Batalkan</button>}</div>
    </form>
    <form className="staff-card staff-form" onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      if(await save('/shops/'+shop.id,'PATCH',Object.fromEntries(new FormData(form)),'QRIS disimpan.'))form.reset();
    }}>
      <Field label="URL HTTPS gambar QRIS toko"><input type="url" name="qris" required placeholder="https://…"/></Field>
      <Field label="Konfirmasi kata sandi"><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={200}/></Field>
      <button disabled={busy}>Simpan QRIS toko</button></form>
    <form className="staff-card staff-form" onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const {currentPassword,...account}=Object.fromEntries(new FormData(form));
      if(await save('/shops/'+shop.id,'PATCH',{currentPassword,account},'Rekening penerima disimpan.'))form.reset();
    }}><h3>Rekening penerima transfer</h3>
      {shop.accounts?.map(a=><p key={a.bank}>{a.bank} · {a.number} · {a.holder}</p>)}
      <Field label="Bank"><select name="bank">{banks.map(b=><option key={b}>{b}</option>)}</select></Field>
      <Field label="Nama pemilik rekening"><input name="holder" maxLength={100} required/></Field>
      <Field label="Nomor rekening"><input name="number" inputMode="numeric" pattern="[0-9]{8,20}" required/></Field>
      <Field label="Konfirmasi kata sandi"><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={200}/></Field>
      <button className="staff-secondary" disabled={busy}>Simpan rekening bank</button>
    </form>
    <form className="staff-card staff-form" onSubmit={event => {
      event.preventDefault(); void save("/shops/" + shop.id, "PATCH", draft, "Profil toko sudah diperbarui.");
    }}>
      <h3>Informasi toko</h3>
      <div className="staff-grid">
        {([["name","Nama toko"],["area","Area"],["address","Alamat"],["hours","Jam operasional"]] as const).map(([key,label]) =>
          <Field key={key} label={label}><input required value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></Field>)}
      </div><button className="staff-primary" disabled={busy}>Simpan profil</button>
    </form>
  </div>;
}

function ServiceForm({ shopId, service, save, busy, close }: { shopId: string; service?: Service; save: Mutation; busy: boolean; close: () => void }) {
  const [draft, setDraft] = useState(service || { name: "", price: 6000, unit: "kg" as Service["unit"], eta: "", available: true });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const path = "/shops/" + shopId + "/services" + (service ? "/" + service.id : "");
    const { name, price, unit, eta, available } = draft;
    if (await save(path, service ? "PUT" : "POST", { name, price, unit, eta, available }, "Layanan sudah disimpan.")) close();
  }
  return <form className="staff-form staff-card" onSubmit={submit}><h3>{service ? "Ubah layanan" : "Layanan baru"}</h3>
    <Field label="Nama layanan"><input autoFocus required value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })}/></Field>
    <div className="staff-grid">
      <Field label="Tarif (Rp)"><input type="number" min="1" step="1" required value={draft.price || ""} onChange={event => setDraft({ ...draft, price: Number(event.target.value) })}/></Field>
      <Field label="Satuan"><select value={draft.unit} onChange={event => setDraft({ ...draft, unit: event.target.value as Service["unit"] })}>
        <option value="kg">Per kilogram</option><option value="pcs">Per buah</option></select></Field>
    </div>
    <Field label="Estimasi pengerjaan"><input required placeholder="Misalnya 2 hari" value={draft.eta} onChange={event => setDraft({ ...draft, eta: event.target.value })}/></Field>
    <label className="staff-check"><input type="checkbox" checked={draft.available} onChange={event => setDraft({ ...draft, available: event.target.checked })}/>Tersedia untuk dipesan</label>
    <div className="staff-actions"><button className="staff-primary" disabled={busy}>Simpan layanan</button>
      <button type="button" className="staff-secondary" onClick={close} disabled={busy}>Batal</button></div>
  </form>;
}

function Catalog({ shop, busy, save }: { shop: Shop; busy: boolean; save: Mutation }) {
  const [editor, setEditor] = useState<string | null>(null);
  return <div className="staff-column"><div className="staff-heading"><h2>Layanan dan harga</h2>
    <button className="staff-secondary" onClick={() => setEditor("new")} disabled={busy}>Tambah layanan</button></div>
    {editor && <ServiceForm key={editor} shopId={shop.id} service={shop.services.find(s => s.id === editor)} close={() => setEditor(null)} save={save} busy={busy}/>}
    {shop.services.map(service => <article key={service.id} className="staff-row staff-card">
      <div className="staff-column"><div className="staff-actions"><h3>{service.name}</h3><Badge value={service.available ? "Tersedia" : "Nonaktif"}/></div>
        <p>{rupiah(service.price)}/{unitLabel(service.unit)} · {service.eta}</p></div>
      <button className="staff-secondary" disabled={busy} onClick={() => setEditor(service.id)} aria-label={"Ubah layanan " + service.name}>Ubah</button>
    </article>)}
    {!shop.services.length && !editor && <Empty title="Belum ada layanan">Tambahkan layanan pertama untuk toko Anda.</Empty>}
  </div>;
}

function OrderCard({ order, admin, busy, save }: { order: Order; admin: boolean; busy: boolean; save: Mutation }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const weighted = order.items.filter(item => item.unit === "kg");
  const [weights, setWeights] = useState<Record<string, string>>(() => Object.fromEntries(
    weighted.map(item => [item.serviceId, String(order.actualQuantities?.[item.serviceId] ?? item.quantity)])
  ));
  const action = (value: string, feedback: string, extra: object = {}) =>
    save("/orders/" + order.id + "/action", "POST", { action: value, ...extra }, feedback);
  const needsWeighing = weighted.length > 0 && order.weightStatus !== "approved";
  const date = new Date(order.createdAt);
  return <article className="staff-card staff-order">
    <div className="staff-row"><h3>{order.id}</h3><Badge value={order.status}/></div>
    <p><strong>{order.customerName}</strong>{admin && <> · {order.shopName}</>}</p>
    {!Number.isNaN(date.getTime()) && <small className="staff-muted">{dateFormat.format(date)} WIB</small>}
    {order.reservation&&<p>{order.reservation.contact} · {order.reservation.phone}<br/>{order.reservation.note}</p>}
    {order.delivery&&<DeliveryInfo delivery={order.delivery}/>}
    {order.dueAt&&<p>Target selesai · {dateFormat.format(new Date(order.dueAt))} WIB {order.status==='Diproses'&&Date.parse(order.dueAt)<Date.now()?'· Terlambat':''}</p>}
    {order.intake&&<p>{order.intake.bags} kantong · {order.intake.label} · {order.intake.condition}</p>}
    {!admin&&order.status==='Diterima'&&!order.intake&&<details><summary>Penerimaan kantong</summary><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action('intake','Penerimaan tercatat.',{bags:Number(f.get('bags')),condition:f.get('condition'),label:f.get('label')})}}>
      <label>Jumlah kantong<input type="number" min="1" max="1000" name="bags" required/></label><label>Label kantong<input name="label" defaultValue={order.id} required maxLength={100}/></label>
      <label>Kondisi awal<input name="condition" required maxLength={400}/></label><button disabled={busy}>Catat penerimaan</button></form></details>}
    {!admin&&['Dalam pengantaran','Dalam penjemputan'].includes(order.status)&&<details><summary>Kunjungan gagal</summary><form onSubmit={e=>{e.preventDefault();void action('delivery-failed','Kunjungan dapat dijadwalkan kembali.',{note:new FormData(e.currentTarget).get('note')})}}>
      <label>Alasan gagal<input required name="note" maxLength={300}/></label><button disabled={busy}>Catat kunjungan gagal</button></form></details>}
    {!admin&&order.delivery&&['Menunggu jadwal','Siap diantar','Siap dijemput'].includes(order.status)&&
      <form key={order.status} className="staff-form" onSubmit={event=>{
        event.preventDefault();
        const values=new FormData(event.currentTarget);
        void action(order.status==='Menunggu jadwal'?'confirm-pickup':order.status==='Siap dijemput'?'reschedule-pickup':'schedule-return','Jadwal tersimpan.',
          {courier:values.get('courier'),scheduledAt:String(values.get('time'))+'+07:00'});
      }}><div className="staff-grid">
        <Field label="Nama kurir"><input required maxLength={80} name="courier" defaultValue={order.delivery.pickupCourier}/></Field>
        <Field label={order.status!=='Siap diantar'?'Jadwal penjemputan (WIB)':'Jadwal pengantaran (WIB)'}><input required name="time" type="datetime-local" min={wibInput()} defaultValue={order.status==='Menunggu jadwal'?wibInput(new Date(order.delivery.pickupAt)):undefined}/></Field>
      </div><button disabled={busy}>{order.status==='Menunggu jadwal'?'Konfirmasi jadwal jemput':order.status==='Siap dijemput'?'Ubah jadwal jemput':'Jadwalkan pengantaran'}</button></form>}
    {!admin&&order.status==='Siap dijemput'&&<button disabled={busy} onClick={()=>void action('pickup-dispatch','Kurir berangkat menjemput.')}>Mulai penjemputan</button>}
    {!admin&&order.status==='Dalam penjemputan'&&<button disabled={busy} onClick={()=>void action('pickup-received','Cucian diterima toko.')}>Cucian tiba di toko</button>}
    {!admin&&order.status==='Terjadwal diantar'&&<button disabled={busy} onClick={()=>void action('return-dispatch','Kurir berangkat mengantar.')}>Mulai pengantaran</button>}
    {order.payment?.reportedAt&&<small>Transfer dilaporkan {dateFormat.format(new Date(order.payment.reportedAt))} WIB</small>}
    {order.payment&&<TransferDetails orderId={order.id} payment={order.payment}/>}
    {!admin&&order.payment?.status==='Menunggu verifikasi'&&<form onSubmit={e=>{e.preventDefault();const reference=new FormData(e.currentTarget).get('reference');if(confirm('Dana sudah cocok dengan mutasi ini?'))void action('verify-transfer','Pembayaran terverifikasi.',{reference})}}>
      <label>Referensi mutasi<input required maxLength={120} name="reference"/></label><button disabled={busy}>Verifikasi dana masuk</button></form>}
    {!admin&&order.payment&&!order.payment.provider&&order.status==='Menunggu pembayaran'&&order.payment.status==='Menunggu transfer'&&<form onSubmit={e=>{e.preventDefault();void action('close-unpaid','Tagihan ditutup.',{note:new FormData(e.currentTarget).get('note')})}}>
      <label>Hasil pemeriksaan mutasi<input name="note" required maxLength={240}/></label><button disabled={busy}>Tutup tagihan lama belum dibayar</button></form>}
    {order.payment?.status==='Menunggu verifikasi'&&!admin&&!order.payment.provider&&<form className="staff-form" onSubmit={e=>{
      e.preventDefault();void action('review-transfer','Pelanggan dapat membaca alasan di nota.',{note:new FormData(e.currentTarget).get('note')});
    }}><label>Alasan jika transfer belum cocok<input name="note" required maxLength={240}/></label><button disabled={busy}>Minta pemeriksaan ulang</button></form>}
    {order.balance&&<section><strong>{order.balance.amount<0?'Pengembalian dana':'Tambahan pembayaran'} · {rupiah(Math.abs(order.balance.amount))}</strong>
      {order.balance.closedAt?<p>Diselesaikan · {order.balance.reference}</p>:<><p>Menunggu penyelesaian</p>
      {admin===(order.payment?.provider==='midtrans' && order.balance.amount<0)&&<form className="staff-form" onSubmit={e=>{
        e.preventDefault();void action('record-settlement','Penyelesaian tercatat.',{amount:order.balance!.amount,note:new FormData(e.currentTarget).get('note')});
      }}><label>Referensi setelah dana diserahkan<input required name="note" maxLength={120}/></label><button disabled={busy}>Catat penyelesaian</button></form>}</>}</section>}
    {order.payment?.provider==='midtrans'&&order.payment.status==='Lunas'&&<section><strong>Pencairan mitra</strong>
      {order.payout?<p>{rupiah(order.payout.amount)} · {order.payout.reference}</p>:<p>Penerimaan tercatat. Pencairan belum tercatat.</p>}
      {admin&&payoutState(order)==='Siap dicairkan'&&<form className="staff-form" onSubmit={e=>{
        e.preventDefault();const form=new FormData(e.currentTarget);void action('record-payout','Pencairan tercatat.',{amount:Number(form.get('amount')),note:form.get('note')});
      }}><label>Nominal yang sudah ditransfer<input required name="amount" type="number" readOnly value={order.payment.amount+(order.priorRefunds||0)+Math.min(0,order.balance?.amount||0)-(order.payout?.amount||0)}/></label>
      {order.payment.sandbox?<p>Pencairan simulasi memakai referensi pesanan.</p>:<label>Referensi transfer<input required name="note" maxLength={120}/></label>}<button disabled={busy}>{order.payment.sandbox?'Catat pencairan simulasi':'Catat pencairan'}</button></form>}</section>}
    {!admin&&['Siap diambil','Dalam pengantaran'].includes(order.status)&&<button disabled={busy} onClick={()=>{if(confirm('Cucian sudah diserahkan kepada pelanggan?'))void action('handover','Serah terima tercatat.')}}>Catat serah terima</button>}
    <OrderDetails id={order.id} revision={order.status} staff admin={admin}/>
    <ul className="staff-order-items">
      {order.items.map(item => <li key={item.serviceId}>
        <div><strong>{item.name}</strong><small>{item.quantity} {unitLabel(item.unit)} × {rupiah(item.price)}</small>
          {order.actualQuantities?.[item.serviceId] != null && <small>Berat aktual {order.actualQuantities[item.serviceId]} kg</small>}</div>
        <span>{rupiah(Math.round(item.price * item.quantity))}</span>
      </li>)}
    </ul>
    <div className="staff-row"><span>{weighted.length ? "Total estimasi" : "Total pesanan"}</span><strong>{rupiah(order.estimatedTotal)}</strong></div>
    {weighted.length > 0 && order.weightStatus !== "none" && order.proposedTotal != null &&
      <div className="staff-row"><span>Total sesuai timbangan</span><strong>{rupiah(order.proposedTotal)}</strong></div>}
    {order.reason && <p className="staff-callout">Alasan penolakan: {order.reason}</p>}
    {order.weightStatus === "pending" && <p className="staff-callout">Menunggu persetujuan pelanggan atas perubahan total.</p>}
    {order.weightStatus === "declined" && <p className="staff-callout">Pelanggan menolak perubahan total. Periksa kembali berat aktual.</p>}

    {!admin && (order.status==="Menunggu jadwal" || (order.status==="Diterima" && order.weightStatus==="declined") || ((!order.prepaid || order.payment?.status==="Lunas") && order.status === "Menunggu konfirmasi")) && <>
      <div className="staff-actions">{order.status==="Menunggu konfirmasi"&&<button className="staff-primary" disabled={busy} onClick={() => void action("accept", "Pesanan diterima.")}>Terima pesanan</button>}
        <button className="staff-danger" disabled={busy} onClick={() => setRejecting(!rejecting)}>Tolak pesanan</button></div>
      {rejecting && <form className="staff-form" onSubmit={event => {
        event.preventDefault(); if (reason.trim()) void action("reject", "Alasan penolakan sudah disimpan.", { reason: reason.trim() });
      }}><Field label="Alasan penolakan"><input required value={reason} onChange={event => setReason(event.target.value)} autoFocus/></Field>
        <div className="staff-actions"><button className="staff-danger" disabled={busy || !reason.trim()}>Konfirmasi penolakan</button>
          <button type="button" className="staff-secondary" disabled={busy} onClick={() => setRejecting(false)}>Batal</button></div></form>}
    </>}
    {!admin && order.status === "Diterima" && <>
      {needsWeighing && order.weightStatus !== "pending" && <form className="staff-form" onSubmit={event => {
        event.preventDefault();
        void action("weigh", "Berat aktual sudah disimpan.", {
          actualQuantities: Object.fromEntries(weighted.map(item => [item.serviceId, Number(weights[item.serviceId])]))
        });
      }}><div className="staff-grid">{weighted.map(item =>
        <Field key={item.serviceId} label={"Berat aktual " + item.name + " (kg)"}>
          <input type="number" min="0.01" step="0.01" required value={weights[item.serviceId] ?? ""}
            onChange={event => setWeights({ ...weights, [item.serviceId]: event.target.value })}/>
        </Field>)}</div><button className="staff-secondary" disabled={busy}>Simpan timbangan</button></form>}
      <button className="staff-primary" disabled={busy || needsWeighing}
        onClick={() => void action("process", "Pesanan mulai diproses.")}>Mulai proses</button>
    </>}
    {!admin && order.status === "Diproses" && <button className="staff-primary" disabled={busy}
      onClick={() => void action("finish", "Pesanan sudah selesai.")}>{order.delivery?'Siap diantar':'Siap diambil'}</button>}
  </article>;
}

function OrderEntry({queue,...props}: Parameters<typeof OrderCard>[0] & {queue?:string}) {
  const {order,admin}=props;
  const returning=queue==="Pengantaran";
  const delivery=(returning || queue==="Penjemputan") && order.delivery;
  const payment=queue==="Pembayaran" ? order.payment : undefined;
  const time=delivery && (returning?delivery.returnAt:delivery.pickupAt);
  const courier=delivery && (returning?delivery.returnCourier:delivery.pickupCourier);
  return <details className="work-entry">
    <summary><span className="entry-person"><strong>{order.customerName}</strong><small>{order.id}{admin && ' · '+order.shopName} · {order.delivery?'Antar-jemput':'Antar sendiri'}</small>
      {delivery && <small>{time?(order.status==="Menunggu jadwal"?"Usulan · ":"")+dateFormat.format(new Date(time))+" WIB":"Belum dijadwalkan"} · {courier||"Belum ada kurir"}</small>}</span>
      <span className="entry-state"><Badge value={payment?.status ?? order.status}/>{payment?<small>{payment.bank}</small>:order.payment?.status==='Menunggu verifikasi' && <small>{admin?"Menunggu verifikasi mitra":"Periksa pembayaran"}</small>}</span>
      <strong className="entry-total">{rupiah(payment?.amount ?? order.total ?? order.estimatedTotal)}</strong><ChevronDown aria-hidden="true" size={16}/>
    </summary>
    <OrderCard {...props}/>
  </details>;
}

const historyDay = new Intl.DateTimeFormat("id-ID", {day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"});
const historyMonth = new Intl.DateTimeFormat("id-ID", {month:"long",year:"numeric",timeZone:"Asia/Jakarta"});

function OrderHistory({orders,admin,busy,save}: {orders:Order[];admin:boolean;busy:boolean;save:Mutation}) {
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const [month,setMonth]=useState("");
  const sorted=[...orders].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const months=new Set<string>();
  const groups=new Map<string,Order[]>();
  const search=query.trim().toLocaleLowerCase("id");
  let count=0;
  for(const order of sorted){
    const date=new Date(order.createdAt);
    const period=historyMonth.format(date);
    months.add(period);
    if((month && period!==month)||(status && order.status!==status))continue;
    if(![order.id,order.customerName,order.shopName].join(" ").toLocaleLowerCase("id").includes(search))continue;
    const day=historyDay.format(date);
    if(!groups.has(day))groups.set(day,[]);
    groups.get(day)!.push(order);
    count++;
  }
  return <section className="staff-column history-view">
    <div className="staff-heading"><h2>Riwayat pesanan</h2><small aria-live="polite">{count} pesanan</small></div>
    {orders.length>0 && <div className="history-filters">
      <Field label="Cari riwayat"><input type="search" placeholder={admin?"Pelanggan, nomor, atau toko":"Pelanggan atau nomor pesanan"} value={query} onChange={e=>setQuery(e.target.value)}/></Field>
      <Field label="Bulan pemesanan"><select value={month} onChange={e=>setMonth(e.target.value)}><option value="">Semua bulan</option>{Array.from(months,m=><option key={m}>{m}</option>)}</select></Field>
      <Field label="Status akhir"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Semua status</option>{["Selesai","Sudah diserahkan","Ditolak"].map(s=><option key={s}>{s}</option>)}</select></Field>
    </div>}
    {Array.from(groups,([day,entries])=><section className="history-day" key={day}>
      <h3>{day}</h3>{entries.map(order=><OrderEntry key={order.id} order={order} admin={admin} busy={busy} save={save}/>)}
    </section>)}
    {!count && <Empty title={orders.length?"Tidak ada hasil":"Belum ada riwayat"}>{orders.length?<button type="button" onClick={()=>{setQuery("");setStatus("");setMonth("")}}>Hapus filter</button>:"Pesanan selesai, diserahkan, dan ditolak akan tampil di sini."}</Empty>}
  </section>;
}

function OrderList({ orders, admin, busy, save, filter, setFilter }: { filter:string; setFilter:(s:string)=>void; orders: Order[]; admin: boolean; busy: boolean; save: Mutation }) {

  const [query, setQuery] = useState("");
  const results = orders.filter(o => (filter === "Semua" || o.status === filter) &&
    [o.id, o.customerName, o.shopName].join(" ").toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id")));
  return <section className="staff-column"><div className="staff-heading"><h2>{admin ? "Pesanan platform" : "Pesanan toko"}</h2><small>{results.length} pesanan</small></div>
    <div className="staff-grid"><Field label="Cari pesanan"><input type="search" value={query} placeholder={admin ? "Nomor pesanan atau toko" : "Nomor pesanan atau pelanggan"}
      onChange={event => setQuery(event.target.value)}/></Field>
      <Field label="Status pesanan"><select value={filter} onChange={event => setFilter(event.target.value)}>
        {["Semua","Menunggu jadwal","Siap dijemput","Dalam penjemputan","Siap diantar","Terjadwal diantar","Dalam pengantaran", "Menunggu pembayaran","Menunggu konfirmasi","Diterima","Diproses","Siap diambil",...(admin?closedStatuses:[])].map(s => <option key={s}>{s}</option>)}
      </select></Field></div>
    {results.map(order => <OrderEntry key={order.id} order={order} admin={admin} busy={busy} save={save}/>)}
    {!results.length && <Empty title={orders.length ? "Pesanan tidak ditemukan" : "Belum ada pesanan"}>
      {orders.length ? "Coba ganti kata pencarian atau pilihan status." : admin ? "Pesanan yang dibuat pelanggan akan tampil di sini." : "Pesanan pelanggan untuk toko Anda akan tampil di sini."}
    </Empty>}
  </section>;
}

function Partners({ shops, busy, save }: { shops: Shop[]; busy: boolean; save: Mutation }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const shown = shops.filter(shop => (shop.name + " " + shop.area).toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id")));
  return <section className="staff-column"><div className="staff-heading"><h2>Mitra laundry</h2></div>
    <Field label="Cari mitra"><input type="search" placeholder="Nama toko atau area" value={query} onChange={event => setQuery(event.target.value)}/></Field>
    {shown.map(shop => <details className="work-entry" key={shop.id}>
      <summary><span className="entry-person"><strong>{shop.name}</strong><small>{shop.area} · {shop.hours}</small></span>
        <Badge value={shop.active ? "Aktif" : shop.pendingReview?"Menunggu pemeriksaan":"Nonaktif"}/><ChevronDown size={16} aria-hidden="true"/>
      </summary>
      <div className="staff-card staff-column">
      {!shop.accounts?.length&&!shop.qris&&!shop.automaticQris&&<small>Rekening atau QRIS belum diatur</small>}
      {!shop.services.some(s=>s.available)&&<small>Belum ada layanan tersedia</small>}
      <div className="staff-row"><p className="staff-muted">{shop.address}</p>
        <button className="staff-secondary" disabled={busy} onClick={() => setSelected(shop.id)}>{shop.active ? "Nonaktifkan" : "Aktifkan"} toko</button></div>
      {selected === shop.id && <div className="staff-callout staff-column">
        <p>{shop.active ? "Nonaktifkan " + shop.name + "? Pesanan baru akan dihentikan. Riwayat tetap tersedia." : "Aktifkan " + shop.name + " agar pelanggan dapat memesan kembali?"}</p>
        <div className="staff-actions"><button className="staff-primary" disabled={busy} onClick={async () => {
          if (await save("/shops/" + shop.id + "/active", "PATCH", { active: !shop.active }, "Status mitra sudah diperbarui.")) setSelected(null);
        }}>Ya, {shop.active ? "nonaktifkan" : "aktifkan"}</button>
          <button className="staff-secondary" disabled={busy} onClick={() => setSelected(null)}>Batal</button></div></div>}
    </div></details>)}
    {!shown.length && <Empty title="Mitra tidak ditemukan">Coba cari dengan nama toko atau area lain.</Empty>}
  </section>;
}

export default function Staff({ user, onChange }: { user: User; onChange?: () => void }) {
  if(user.role==='admin' && user.scopes && !user.scopes.some(s=>['partners','support','finance'].includes(s)))
    return <section><h1>Ruang admin</h1><a href="#pengaturan">Pengaturan akun</a></section>;
  return <Workspace key={user.id || user.role + (user.shopId || "")} user={user} onChange={onChange}/>;
}

function Workspace({ user, onChange }: { user: User; onChange?: () => void }) {
  const admin = user.role === "admin";
  const [orderFilter,setOrderFilter]=useState("Semua");
  const [pendingOnly,setPendingOnly]=useState(true);
  const [payoutStore,setPayoutStore]=useState('');
  const [payoutFilter,setPayoutFilter]=useState("Semua");
  const allowed=(scope:string)=>!admin||!user.scopes||user.scopes.includes(scope);
  const canSeeOrders=allowed('support')||allowed('finance');
  const [tab, setTab] = useState(admin ? (allowed('partners')?'Mitra laundry':allowed('finance')?'Pencairan QRIS':'Bantuan pesanan') : 'Pesanan');
  const [cursor,setCursor]=useState(""),[search,setSearch]=useState("");
  const [data, setData] = useState<{ shops: Shop[]; orders: Order[];next:string|null;summary:Totals[] } | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const sequence = useRef(0);
  const shopCache=useRef<{at:number;shops:Shop[]}|null>(null);
  const refresh = useCallback(async (force=false) => {
    const id = ++sequence.current;
    const params=new URLSearchParams({page:'1',queue:tab,before:cursor,q:search,status:tab==='Pesanan'?orderFilter:'Semua',pending:pendingOnly?'1':'0',payout:payoutFilter,shop:payoutStore});
    const [shops,page,summary]=await Promise.all([(!force&&shopCache.current&&Date.now()-shopCache.current.at<60000?shopCache.current.shops:request<Shop[]>('/shops')),(['Pesanan','Riwayat','Bantuan pesanan','Pencairan QRIS','Pembayaran','Penjemputan','Pengantaran','Meja timbang'].includes(tab)?request<{orders:Order[];next:string|null}>('/orders?'+params):{orders:[],next:null}),canSeeOrders?request<Totals[]>('/orders?summary=1'):[]]);
    if (sequence.current === id){
      if(shopCache.current?.shops!==shops)shopCache.current={at:Date.now(),shops};
      setData({shops,...page,summary});
    }
  }, [tab,cursor,search,orderFilter,pendingOnly,payoutFilter,payoutStore,canSeeOrders]);
  useEffect(() => {
    let active = true;
    const update = () => {
      if (!document.hidden && !running.current) void refresh().catch(error => {
        if (active) setNotice({ error: true, text: messageOf(error) });
      });
    };
    update();
    const timer = window.setInterval(update, 20000);
    window.addEventListener("focus", update);
    return () => { active = false; sequence.current++; window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, [refresh]);
  const save: Mutation = async (path, method, body, text) => {
    if (running.current) return false;
    running.current = true; setBusy(true); setNotice(null);
    try {
      await request(path, method, body);
    } catch (error) {
      setNotice({ error: true, text: messageOf(error) }); return false;
    } finally {
      // Keep the form locked through refresh after a successful mutation.
    }
    try {
      await refresh(true); onChange?.(); setNotice({ error: false, text });
    } catch {
      setNotice({ error: true, text: text + " Muat ulang halaman untuk melihat data terbaru." });
    }
    return true;
  };
  const guardedSave: Mutation = async (...args) => {
    if (running.current) return false;
    try { return await save(...args); }
    finally { running.current = false; setBusy(false); }
  };
  const shop = data?.shops.find(s => s.id === user.shopId);
  const payments = (data?.orders || []).filter(o=>o.payment);
  const waiting = payments.filter(o=>o.payment?.status==='Menunggu verifikasi').sort((a,b)=>
    (a.payment?.reportedAt || a.createdAt).localeCompare(b.payment?.reportedAt || b.createdAt));
  const [catalogShop,setCatalogShop]=useState("");
  const managedShop=data?.shops.find(s=>s.id===catalogShop) ?? data?.shops[0];
  const allCentral=payments.filter(o=>o.payment?.provider==='midtrans' && o.payment.status==='Lunas');
  const centralPayments=allCentral.filter(o=>!payoutStore || o.shopId===payoutStore);
  const shownPayouts=centralPayments.filter(o=>payoutFilter==="Semua" || payoutState(o)===payoutFilter);

  const sections: [string, [string, typeof Store][]][] = admin ? [
    ["Mitra", [["Mitra laundry",Store],["Katalog mitra",Tags],["Rekap toko",ChartNoAxesColumn]]],
    ["Keuangan", [["Pencairan QRIS",ReceiptText],["Pembayaran",ReceiptText],["Laporan penjualan",ChartNoAxesColumn]]],
    ["Pengawasan", [["Bantuan pesanan",ClipboardList],["Pesanan",ClipboardList],["Riwayat",History],["Log aktivitas",ClipboardList]]]
  ] : [
    ["Operasional", [["Bantuan pesanan",ClipboardList],["Pesanan",ClipboardList],["Penjemputan",Truck],["Meja timbang",Scale],["Pengantaran",PackageCheck],["Riwayat",History]]],
    ["Keuangan", [["Pembayaran",ReceiptText],["Pencairan QRIS",ReceiptText],["Laporan penjualan",ChartNoAxesColumn]]],
    ["Toko", [["Layanan dan harga",Tags],["Toko saya",Store]]]
  ];
  const visibleSections=sections.filter(([group])=>!admin||allowed(group==='Mitra'?'partners':group==='Keuangan'?'finance':'support'));
  function chooseSection(name:string){
    setCursor("");setSearch("");setOrderFilter("Semua");setTab(name);setNotice(null);
  }
  const queueStatuses=tab==="Penjemputan"?["Menunggu jadwal","Menunggu pembayaran","Menunggu konfirmasi","Siap dijemput","Dalam penjemputan"]:["Siap diantar","Terjadwal diantar","Dalam pengantaran"];
  const deliveryQueue=(data?.orders??[]).filter(o=>o.delivery&&queueStatuses.includes(o.status))
    .sort((a,b)=>tab==="Pengantaran"?(a.delivery!.returnAt??"").localeCompare(b.delivery!.returnAt??""):Date.parse(a.delivery!.pickupAt)-Date.parse(b.delivery!.pickupAt));
  const weighing = data?.orders.filter(order => order.status === "Diterima" && ["none","declined"].includes(order.weightStatus) && order.items.some(item => item.unit === "kg")) ?? [];
  const history = data?.orders.filter(order => closedStatuses.includes(order.status)) ?? [];
  return <section className="staff" data-role={admin ? "admin" : "mitra"}>
    <header className="staff-hero"><div>
      <span className="staff-role">{admin ? "Super Admin" : "Ruang Mitra"}</span>
      <h1>{admin ? "Operasional platform" : shop?.name || "Toko saya"}</h1>
      {!admin && shop?.area && <small>{shop.area} · Surabaya</small>}
    </div></header>
    {data && <div className="work-priorities" aria-label="Akses cepat">
      {(admin ? [
        {name:"Toko terdaftar", value:data.shops.length, to:"Mitra laundry"},
        {name:"QRIS siap dicairkan",value:data.summary.reduce((n,r)=>n+r.payable,0),to:"Pencairan QRIS"},
        {name:"Seluruh pesanan",value:data.summary.reduce((n,r)=>n+r.total,0),to:"Pesanan"}
      ] : [
        {name:"Pesanan menunggu konfirmasi",value:data.summary.reduce((n,r)=>n+r.confirmation,0),to:"Pesanan"},
        {name:"Siap ditimbang",value:data.summary.reduce((n,r)=>n+r.weighing,0),to:"Meja timbang"},
        {name:"Transfer perlu verifikasi",value:data.summary.reduce((n,r)=>n+r.waiting,0),to:"Pembayaran"}
      ]).filter(item=>!admin||allowed(item.to==='Mitra laundry'?'partners':item.to==='Pesanan'?'support':'finance')).map(item=><button key={item.name} onClick={()=>{setCursor("");setSearch("");setPendingOnly(true);setTab(item.to);setNotice(null);if(item.to==="Pencairan QRIS"){setPayoutStore("");setPayoutFilter("Siap dicairkan")}setOrderFilter(!admin && item.to==="Pesanan"?"Menunggu konfirmasi":"Semua")}}><span>{item.name}</span><strong>{item.value}</strong><ArrowUpRight size={17}/></button>)}
    </div>}
    <div className="staff-layout"><nav className="staff-nav" aria-label={admin ? "Navigasi admin" : "Navigasi mitra"}>
      <select className="mobile-work-menu" aria-label={admin?"Menu admin":"Menu mitra"} value={tab} onChange={e=>chooseSection(e.target.value)}>
        {visibleSections.map(([group,items])=><optgroup key={group} label={group}>{items.map(([name])=><option key={name}>{name}</option>)}</optgroup>)}
      </select>
      {visibleSections.map(([group,items])=><Fragment key={group}><span className="staff-nav-group">{group}</span>{items.map(([name,Icon]) =>
        <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => chooseSection(name)}><Icon size={19} aria-hidden="true"/>{name}</button>)}</Fragment>)}
    </nav><div className="staff-column">
      {data&&tab==="Bantuan pesanan"&&<section><h2>Bantuan pesanan</h2>{!data?.orders.some(o=>o.support?.open)&&<p>Belum ada laporan terbuka.</p>}{data?.orders.filter(o=>o.support?.open).map(o=><OrderEntry key={o.id} order={o} admin={admin} busy={busy} save={guardedSave}/>)}</section>}
      {data&&['Pesanan','Riwayat','Bantuan pesanan','Pencairan QRIS','Pembayaran','Penjemputan','Pengantaran','Meja timbang'].includes(tab)&&<div><label>Cari di seluruh antrean<input type="search" value={search} onChange={e=>{setCursor('');setSearch(e.target.value)}}/></label>
      {cursor&&<button onClick={()=>setCursor('')}>Halaman pertama</button>}{data.next&&<button onClick={()=>setCursor(data.next!)}>Halaman berikutnya</button>}</div>}
      {notice && <p className="staff-notice" role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      {!data && (!notice ? <p role="status">Memuat ruang kerja…</p> : <button className="staff-secondary" onClick={() => {
        setNotice(null); void refresh().catch(error => setNotice({ error: true, text: messageOf(error) }));
      }}>Coba lagi</button>)}
      {admin && tab === "Log aktivitas" && <ActivityLog/>}
      {data && tab === "Laporan penjualan" && <SalesReport shops={admin?data.shops:undefined}/>}
      {data && tab === "Pencairan QRIS" && <section className="staff-column">
        <h2>Pencairan QRIS</h2>
        {admin&&<label className="staff-field">Toko mitra<select value={payoutStore} onChange={e=>{setCursor('');setPayoutStore(e.target.value)}}>
          <option value="">Semua toko</option>{data.shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <div className="sales-totals"><div>Pembayaran pelanggan · bruto<strong>{rupiah(data.summary.filter(r=>!payoutStore||r.shop_id===payoutStore).reduce((sum,r)=>sum+r.gross,0))}</strong></div>
          <div>Sudah ditransfer ke mitra<strong>{rupiah(data.summary.filter(r=>!payoutStore||r.shop_id===payoutStore).reduce((sum,r)=>sum+r.paid,0))}</strong></div></div>
        <Field label="Status pencairan"><select value={payoutFilter} onChange={e=>{setCursor('');setPayoutFilter(e.target.value)}}>
          {["Semua","Siap dicairkan","Belum memenuhi syarat","Sudah ditransfer"].map(state=><option key={state}>{state}</option>)}</select></Field>
        {shownPayouts.length?shownPayouts.map(o=><details className="staff-details" key={o.id}>
          <summary>{o.shopName} · {o.id} · {payoutState(o)}</summary>
          {payoutState(o)==="Belum memenuhi syarat" && <p>{o.support?.open?"Selesaikan laporan di Bantuan pesanan.":o.status==="Ditolak"?"Pesanan ditolak.":o.balance&&!o.balance.closedAt?"Selisih biaya masih terbuka.":!closedStatuses.includes(o.status)?"Menunggu penyelesaian pesanan.":"Tidak ada nominal yang dapat dicairkan."}</p>}
          <OrderCard order={o} admin={admin} busy={busy} save={guardedSave}/></details>):<Empty title="Tidak ada pencairan dalam pilihan ini">Penerimaan QRIS muncul setelah pembayaran dikonfirmasi.</Empty>}
      </section>}
      {data && tab === "Pembayaran" && <section className="staff-column"><h2>Pembayaran</h2>
        <div className="staff-actions"><button aria-pressed={pendingOnly} onClick={()=>{setCursor('');setPendingOnly(true)}}>{admin?"Menunggu verifikasi mitra":"Perlu verifikasi"} ({data.summary.reduce((sum,row)=>sum+row.waiting,0)})</button><button aria-pressed={!pendingOnly} onClick={()=>{setCursor('');setPendingOnly(false)}}>Semua pembayaran</button></div>
        {pendingOnly && !waiting.length && <Empty title="Semua transfer sudah diperiksa">Konfirmasi baru dari pelanggan akan muncul di sini.</Empty>}
        {(pendingOnly?waiting:payments).map(order=><OrderEntry key={order.id} order={order} queue="Pembayaran" admin={admin} busy={busy} save={guardedSave}/>)}
        {!pendingOnly&&!payments.length&&<Empty title="Belum ada tagihan transfer">Tagihan muncul setelah pelanggan memilih rekening pembayaran.</Empty>}
      </section>}
      {data && tab === "Rekap toko" && admin && <section className="staff-column">
        <h2>Rekap toko</h2>
        <div className="shop-ledger">{data.shops.map(store => {
          const summary=data.summary.find(r=>r.shop_id===store.id);
          return <article key={store.id}><img src={store.photo} alt=""/><div><h3>{store.name}</h3><small>{store.area}</small></div>
            <dl><dt>Pesanan</dt><dd>{summary?.total??0}</dd><dt>Selesai</dt><dd>{summary?.completed??0}</dd></dl>
          </article>;
        })}</div>
      </section>}
      {data && tab === "Riwayat" && <OrderHistory orders={history} admin={admin} busy={busy} save={guardedSave}/>}
      {data&&["Penjemputan","Pengantaran"].includes(tab)&&<section className="staff-column">
        <div className="staff-heading"><h2>{tab}</h2><small>{deliveryQueue.length} pesanan</small></div>
        {deliveryQueue.map(order=><OrderEntry key={order.id} order={order} queue={tab} admin={admin} busy={busy} save={guardedSave}/>)}
        {!deliveryQueue.length&&<p>Belum ada pesanan dalam antrean ini.</p>}
      </section>}
      {data && tab === "Meja timbang" && <section className="staff-column">
        <div className="staff-heading"><h2>{tab}</h2><ReceiptText aria-hidden="true"/></div>
        {weighing.map(order =>
          <OrderEntry key={order.id} order={order} admin={admin} busy={busy} save={guardedSave}/>)}
        {tab === "Meja timbang" && !weighing.length && <Empty title="Meja timbang kosong">Pesanan kiloan muncul di sini setelah kamu menerimanya.</Empty>}
      </section>}
      {data && tab === "Pesanan" && <OrderList filter={orderFilter} setFilter={setOrderFilter} orders={admin?data.orders:data.orders.filter(o=>!closedStatuses.includes(o.status))} admin={admin} busy={busy} save={guardedSave}/>}
      {admin && data && tab === "Mitra laundry" && <Partners shops={data.shops} busy={busy} save={guardedSave}/>}
      {admin && data && tab === "Katalog mitra" && <section className="staff-column"><h2>Katalog mitra</h2><Field label="Pilih toko"><select value={managedShop?.id || ""} onChange={e=>setCatalogShop(e.target.value)}>{data.shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>{managedShop && <Catalog key={managedShop.id} shop={managedShop} busy={busy} save={guardedSave}/>}</section>}
      {shop && tab === "Toko saya" && <ShopProfile key={shop.id} shop={shop} busy={busy} save={guardedSave}/>}
      {shop && tab === "Layanan dan harga" && <Catalog shop={shop} busy={busy} save={guardedSave}/>}
    </div></div>
  </section>;
}
