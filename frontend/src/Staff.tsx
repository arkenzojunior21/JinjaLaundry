import {VisitChange} from './VisitChange';
import {Moderation} from './Moderation';
import {ConversionReport} from './ConversionReport';
import {Reconciliation} from './Reconciliation';
import {BagCheck} from './BagCheck';
import {Evidence} from './Evidence';
import {CourierFields,DriverList} from './Couriers';
import {Metrics} from './Metrics';
import {Resources} from './Resources';
import {BagLabels} from './BagLabels';
import catalog from '../../shared/catalog.json';
import {ServiceIcon, serviceUnit} from './ServiceIcon';
import {CommissionSettings, FinanceTotals, type Finance} from './Commission';
// Ruang kerja mitra dan admin. Mulai dari Workspace untuk navigasi lalu OrderCard untuk tombol tindakan per pesanan.
import {confirmAction} from './confirmAction';
import {HoursRange,Holidays,VisitTime} from './ScheduleFields';
import {OrderDetails} from './OrderDetails';
import type {Balance,Payout,Delivery,DeliveryOption} from './api';
import {DeliveryInfo,wibInput} from './DeliveryInfo';
import {AccountAccess, Operations, PrivacyRequests} from './AdminTools';
import {SalesReport} from './SalesReport';
import {banks,TransferDetails,type Payment,type Destination} from './Banks';
import { Users, ShieldCheck, Activity, Truck, PackageCheck, ChevronDown, Store, ReceiptText, ClipboardList, Scale, Tags, History, ChartNoAxesColumn, ArrowUpRight} from "lucide-react";
import { createContext,useContext,Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import "./staff.css";

import type {User} from './api';
import {ShopAccountSettings} from './AccountSettings';

type WorkspaceProps={user:User;onChange?:()=>void;shopPage?:boolean};
type Service = { id: string; name: string; unit: "kg" | "pcs"; price: number; eta: string; available: boolean };
type Shop = { pendingReview?:boolean; delivery?:DeliveryOption; payoutSandbox?:boolean; accounts?:Destination[];
  id: string; name: string; area: string; address: string; hours: string; photo: string;
  active: boolean; services: Service[]; catalogProposals?: {id:string;kind:string;name:string;reason:string;status:string}[]; catalogCorrections?: {id:string; note:string; response?:string}[];
};
type Line = { serviceId: string; name: string; unit: "kg" | "pcs"; price: number; quantity: number };
type Order = {
  commissionRate?:number; grossAmount:number; commissionAmount:number; netAmount:number;
  adjustmentAmount:number; availableAmount:number; recoveryAmount:number;
  production?:{step:string;at:string;rack?:string;machine?:string}[];disputeUntil?:string;dueAt?:string;intake?:{bags:number;label:string;condition:string}; support?:{open:boolean}; delivery?:Delivery; balance?:Balance;payout?:Payout; prepaid?:boolean; payment?:Payment;reservation?:{contact:string;phone:string;note:string};
  id: string; shopId: string; shopName: string; customerName: string; customerPhoto?: string; status: string; createdAt: string;
  items: Line[]; estimatedTotal: number; total: number; reason: string;
  weightStatus: "none" | "pending" | "approved" | "declined"; actualQuantities: Record<string, number>;
  proposedTotal: number | null;
};
type Totals=Finance & {adjustments:number;shop_id:string;total:number;completed:number;waiting:number;confirmation:number;weighing:number;payable:number;gross:number;paid:number};
type Mutation = (path: string, method: "POST" | "PATCH" | "PUT", data: object, message: string) => Promise<boolean>;
const rupiah = (value: number) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(value);
const unitLabel = (unit: string) => unit === "pcs" ? "buah" : "kg";
const closedStatuses = ["Selesai", "Sudah diserahkan", "Dibatalkan", "Ditolak"];
// Status pencairan ke mitra berbeda dari status pembayaran pelanggan.
function payoutState(order: Order) {
  if (order.availableAmount > 0) return "Siap dicairkan";
  return order.payout ? "Sudah ditransfer" : "Belum memenuhi syarat";
}
const dateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const messageOf = (error: unknown) => error instanceof Error ? error.message : "Terjadi kesalahan. Silakan coba lagi.";

// Permintaan ruang kerja melewati satu fungsi agar pemanggil menangani respons secara konsisten.
async function request<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch("/api" + path, {
    method, credentials: "same-origin",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
  });
  const result = await response.json();
  if(response.status===401) window.dispatchEvent(new Event('jinja-session-expired'));
  if (!response.ok) throw new Error(result.error || result.message || "Permintaan belum berhasil.");
  if(method!=='GET'&&path.startsWith('/orders/'))window.dispatchEvent(new Event('jinja-order-updated'));
  return result as T;
}

type ActivityEntry={id:string;occurred_at:string;username:string;shop:string;order_id:string|null;description:string};
// Log membantu pengelola menelusuri tindakan yang sudah dilakukan.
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

// Area dan biaya yang disimpan toko dipakai untuk menyaring pilihan jemput di Reservation.tsx.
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
      <HoursRange start={shop.delivery?.start} end={shop.delivery?.end}/>
      <Field label="Kapasitas kunjungan per jam"><input type="number" name="capacity" min="1" max="1000" defaultValue={shop.delivery?.capacity??4} required/></Field>
      <Holidays initial={shop.delivery?.holidays}/>
      <Field label="Ongkir pulang-pergi (Rp)"><input type="number" name="fee" required min={0} max={1000000} defaultValue={shop.delivery?.fee}/></Field>
    </div>}
    <button disabled={busy}>Simpan pengaturan antar-jemput</button>
  </form>;
}

// Pisahkan data profil yang sedang diedit dari data toko yang sudah disimpan.
function ShopProfile({ shop, save, busy }: { shop: Shop; save: Mutation; busy: boolean }) {
  const [draft, setDraft] = useState({ name: shop.name, area: shop.area, address: shop.address, hours: shop.hours });
  const [candidate, setCandidate] = useState("");
  const [error, setError] = useState("");
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const generation = useRef(0);

  // Pemilihan berkas menyiapkan foto terlebih dahulu. Pengiriman dilakukan melalui submitPhoto.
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
      const {currentPassword,...account}=Object.fromEntries(new FormData(form));
      if(await save('/shops/'+shop.id,'PATCH',{currentPassword,account},'Rekening pencairan toko disimpan.'))form.reset();
    }}><h3>Rekening pencairan toko</h3>
      <p>Rekening terakhir yang disimpan menjadi tujuan pencairan pendapatan toko.</p>
      {shop.accounts?.slice(-1).map(a=><p key={a.bank}><strong>{a.bank} · {a.number}</strong> · {a.holder}</p>)}
      {shop.payoutSandbox && <button type="button" className="staff-secondary" disabled={busy} onClick={event=>{
        const form=event.currentTarget.form!;
        const holder=form.elements.namedItem("holder") as HTMLInputElement;
        const number=form.elements.namedItem("number") as HTMLInputElement;
        holder.value="Simulasi "+shop.name.slice(0,90);
        number.value="9900"+String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
      }}>Isi rekening contoh untuk simulasi</button>}
      <Field label="Bank"><select name="bank">{banks.map(b=><option key={b}>{b}</option>)}</select></Field>
      <Field label="Nama pemilik rekening"><input name="holder" maxLength={100} required/></Field>
      <Field label="Nomor rekening"><input name="number" inputMode="numeric" pattern="[0-9]{8,20}" required/></Field>
      <Field label="Konfirmasi kata sandi"><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={200}/></Field>
      <button className="staff-secondary" disabled={busy}>Simpan rekening pencairan</button>
    </form>
    <form className="staff-card staff-form" onSubmit={event => {
      event.preventDefault(); void save("/shops/" + shop.id, "PATCH", draft, "Profil toko sudah diperbarui.");
    }}>
      <h3>Informasi toko</h3>
      <div className="staff-grid">
        {([["name","Nama toko"],["area","Area"],["address","Alamat"]] as const).map(([key,label]) =>
          <Field key={key} label={label}><input required value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></Field>)}
        <details><summary>Jam operasional · {draft.hours}</summary><HoursRange start={Number(shop.hours.match(/^(\d{1,2})[:.]/)?.[1]??8)} end={Number(shop.hours.match(/[-–]\s*(\d{1,2})[:.]/)?.[1]??18)} onChange={hours=>setDraft({...draft,hours})}/></details>
      </div><button className="staff-primary" disabled={busy}>Simpan profil</button>
    </form>
  </div>;
}

// Form yang sama menangani tambah dan edit. Keberadaan service menentukan operasi yang dikirim.
function ServiceForm({ shopId, service, save, busy, close }: { shopId: string; service?: Service; save: Mutation; busy: boolean; close: () => void }) {
  const [draft, setDraft] = useState(service || { name: "", price: 6000, unit: "kg" as Service["unit"], eta: "", available: true });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const path = "/shops/" + shopId + "/services" + (service ? "/" + service.id : "");
    const { name, price, unit, eta, available } = draft;
    if (await save(path, service ? "PUT" : "POST", { name, price, unit, eta, available }, "Layanan sudah disimpan.")) close();
  }
  return <form className="staff-form staff-card" onSubmit={submit}><h3>{service ? "Ubah layanan" : "Layanan baru"}</h3>
    <Field label="Nama layanan"><select autoFocus required value={draft.name} onChange={event => {
      const item = catalog.find(option => option.name === event.target.value);
      if (item) setDraft({ ...draft, name:item.name, unit:item.unit as Service["unit"] });
    }}>
      <option value="">Pilih layanan</option>
      {service && !catalog.some(item => item.name === service.name) && <option>{service.name}</option>}
      {["kg","pcs"].map(unit => <optgroup key={unit} label={unit==="kg"?"Kiloan":"Satuan"}>
        {catalog.filter(item=>item.unit===unit).map(item=><option key={item.name}>{item.name}</option>)}
      </optgroup>)}
    </select></Field>
    <div className="staff-grid">
      <Field label="Tarif (Rp)"><input type="number" min="1" step="1" required value={draft.price || ""} onChange={event => setDraft({ ...draft, price: Number(event.target.value) })}/></Field>
      <Field label="Satuan"><input readOnly value={draft.name ? serviceUnit(draft) : ""}/></Field>
    </div>
    <Field label="Estimasi pengerjaan"><input required placeholder="Misalnya 2 hari" value={draft.eta} onChange={event => setDraft({ ...draft, eta: event.target.value })}/></Field>
    <label className="staff-check"><input type="checkbox" checked={draft.available} onChange={event => setDraft({ ...draft, available: event.target.checked })}/>Tersedia untuk dipesan</label>
    <div className="staff-actions"><button className="staff-primary" disabled={busy}>Simpan layanan</button>
      <button type="button" className="staff-secondary" onClick={close} disabled={busy}>Batal</button></div>
  </form>;
}

// Katalog menyusun daftar layanan milik satu toko beserta kontrol pengelolaannya.
function Catalog({ shop, busy, save, admin = false }: { admin?: boolean; shop: Shop; busy: boolean; save: Mutation }) {
  const [editor, setEditor] = useState<string | null>(null);
  async function send(event: FormEvent<HTMLFormElement>, correctionId?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("message") ?? "").trim();
    if (!text) return;
    const path = "/shops/" + shop.id + "/catalog-corrections";
    const ok = correctionId
      ? await save(path + "/" + correctionId, "PATCH", {response:text}, "Tanggapan terkirim ke admin.")
      : await save(path, "POST", {note:text}, "Permintaan koreksi terkirim ke mitra.");
    if (ok) form.reset();
  }
  return <div className="staff-column"><div className="staff-heading"><h2>Layanan dan harga</h2>
    {!admin && <button className="staff-secondary" onClick={() => setEditor("new")} disabled={busy}>Tambah layanan</button>}</div>
    {!admin && editor && <ServiceForm key={editor} shopId={shop.id} service={shop.services.find(s => s.id === editor)} close={() => setEditor(null)} save={save} busy={busy}/>}
    {!admin&&<details className="staff-details"><summary>Ajukan kategori atau jenis layanan baru</summary>
      <form className="staff-form" onSubmit={async event=>{
        event.preventDefault();const form=event.currentTarget;
        if(await save('/shops/'+shop.id+'/catalog-proposals','POST',Object.fromEntries(new FormData(form)),'Pengajuan dikirim ke admin.'))form.reset();
      }}>
        <Field label="Jenis pengajuan"><select name="kind"><option>Kategori</option><option>Jenis layanan</option></select></Field>
        <Field label="Nama yang diusulkan"><input name="name" required maxLength={80}/></Field>
        <Field label="Alasan pengajuan"><textarea name="reason" required maxLength={500}/></Field>
        <button disabled={busy}>Kirim ke admin</button>
      </form></details>}
    {!!shop.catalogProposals?.length&&<section className="staff-column"><h3>Pengajuan katalog</h3>
      {shop.catalogProposals.map(p=><article className="staff-card" key={p.id}><h4>{p.kind} · {p.name}</h4><p>{p.reason}</p><strong>{p.status}</strong>
        {admin&&p.status==='Menunggu tinjauan'&&<div className="staff-actions">{['Disetujui','Ditolak'].map(status=><button key={status} disabled={busy} onClick={()=>void save('/shops/'+shop.id+'/catalog-proposals/'+p.id,'PATCH',{status},'Keputusan tersimpan.')}>{status==='Disetujui'?'Setujui':'Tolak'}</button>)}</div>}
      </article>)}</section>}
    {shop.services.map(service => <article key={service.id} className="staff-row staff-card">
      <div className="staff-column"><div className="staff-actions"><ServiceIcon service={service}/><h3>{service.name}</h3><Badge value={service.available ? "Tersedia" : "Nonaktif"}/></div>
        <p>{rupiah(service.price)}/{serviceUnit(service)} · {service.eta}</p></div>
      {!admin && <button className="staff-secondary" disabled={busy} onClick={() => setEditor(service.id)} aria-label={"Ubah layanan " + service.name}>Ubah</button>}
    </article>)}
    {!shop.services.length && !editor && <Empty title="Belum ada layanan">{admin ? "Toko ini belum memiliki layanan." : "Tambahkan layanan pertama untuk toko Anda."}</Empty>}
    {admin && <form className="staff-form staff-card" onSubmit={event=>send(event)}>
      <Field label="Catatan koreksi katalog"><textarea name="message" required maxLength={500} placeholder="Sebutkan layanan dan bagian yang perlu diperiksa."/></Field>
      <button className="staff-primary" disabled={busy}>Kirim permintaan koreksi</button>
    </form>}
    {!!shop.catalogCorrections?.length && <section className="staff-column"><h3>Permintaan koreksi katalog</h3>
      {shop.catalogCorrections.map(entry=><article className="staff-card" key={entry.id}>
        <strong>{entry.response ? "Sudah ditanggapi" : "Menunggu tanggapan mitra"}</strong>
        <p>{entry.note}</p>
        {entry.response && <p>Tanggapan mitra: {entry.response}</p>}
        {!admin && !entry.response && <form className="staff-form" onSubmit={event=>send(event,entry.id)}>
          <Field label="Tanggapan mitra"><textarea name="message" required maxLength={500}/></Field>
          <button className="staff-secondary" disabled={busy}>Kirim tanggapan</button>
        </form>}
      </article>)}</section>}
  </div>;
}

const PayoutShops=createContext<Shop[]>([]);
const VisitConfig=createContext<DeliveryOption|undefined>(undefined);
// Tombol bergantung pada status pesanan dan peran. Cocokkan setiap aksi dengan pemeriksaan di backend/api.mjs.
function OrderCard({ order, admin, busy, save }: { order: Order; admin: boolean; busy: boolean; save: Mutation }) {
  const visitConfig=useContext(VisitConfig);
  const destination=useContext(PayoutShops).find(store=>store.id===order.shopId)?.accounts?.at(-1);
  const [statusNote,setStatusNote]=useState('');
  const statusActions=['confirm-pickup','pickup-dispatch','pickup-received','schedule-return','return-dispatch','accept','reject','process','finish','handover','delivery-failed','close-unpaid','verify-transfer'];
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  // Satuan per potong tidak perlu ditimbang ulang. Gunakan id layanan agar berat tidak tertukar jika urutannya berubah.
  const weighted = order.items.filter(item => item.unit === "kg");
  const [weights, setWeights] = useState<Record<string, string>>(() => Object.fromEntries(
    weighted.map(item => [item.serviceId, String(order.actualQuantities?.[item.serviceId] ?? item.quantity)])
  ));
  // Contoh penimbangan mengirim aksi weigh beserta rincian berat melalui extra.
  const action = async (value: string, feedback: string, extra: object = {}) => {
    const note=statusActions.includes(value)?statusNote.trim():'';
    const saved=await save("/orders/" + order.id + "/action", "POST", { action: value, ...extra, ...(note?{statusNote:note}:{}) }, feedback);
    if(saved&&note)setStatusNote('');
  };
  const needsWeighing = weighted.length > 0 && order.weightStatus !== "approved";
  const date = new Date(order.createdAt);
  return <article className="staff-card staff-order">
    <div className="staff-row"><h3>{order.id}</h3><Badge value={order.status}/></div>
    <p><strong>{order.customerName}</strong>{admin && <> · {order.shopName}</>}</p>
    {!Number.isNaN(date.getTime()) && <small className="staff-muted">{dateFormat.format(date)} WIB</small>}
    {order.commissionRate !== undefined && (order.payment?.provider!=='midtrans' || order.payment.status!=='Lunas') &&
      <p>Tarif komisi {order.commissionRate.toLocaleString('id-ID')}% · Potongan {rupiah(order.commissionAmount)} · Bersih mitra {rupiah(order.netAmount)}</p>}
    {order.reservation&&<p>{order.reservation.contact} · {order.reservation.phone}<br/>{order.reservation.note}</p>}
    {order.delivery&&<DeliveryInfo delivery={order.delivery}/>}
    {!admin&&order.delivery&&["Siap dijemput","Dalam penjemputan","Terjadwal diantar","Dalam pengantaran"].includes(order.status)&&<DriverList order={order.id} assign={id=>save("/couriers/"+order.id,"POST",{courierId:id},"Kurir ditetapkan.")}/>}
    {!admin&&order.intake&&['Diterima','Diproses'].includes(order.status)&&<details>
      <summary>Perbarui estimasi selesai</summary>
      <form className="staff-form" onSubmit={e=>{
        e.preventDefault();const values=new FormData(e.currentTarget);
        void action('revise-target','Estimasi diperbarui.',{dueAt:values.get('time')+'+07:00',reason:values.get('reason')});
      }}>
        <label>Target selesai baru (WIB)<input type="datetime-local" name="time" min={wibInput()} required/></label>
        <label>Alasan untuk pelanggan<input name="reason" required maxLength={240}/></label>
        <button disabled={busy}>Simpan estimasi</button>
      </form></details>}
    {order.dueAt&&<p>Target selesai · {dateFormat.format(new Date(order.dueAt))} WIB {order.status==='Diproses'&&Date.parse(order.dueAt)<Date.now()?'· Terlambat':''}</p>}
    {order.status==='Sudah diserahkan'&&<p>Menunggu konfirmasi pelanggan{order.disputeUntil?' · Masa sanggah sampai '+dateFormat.format(new Date(order.disputeUntil))+' WIB':''}</p>}
    {!admin&&order.intake&&order.status==='Diterima'&&<Evidence orderId={order.id} ticket="Penerimaan" disabled={busy}/>}
    {!admin&&order.intake&&<details><summary>QR kantong</summary><BagLabels id={order.id} count={order.intake.bags}/></details>}
    {order.intake&&<p>{order.intake.bags} kantong · {order.intake.label} · {order.intake.condition}</p>}
    {!admin&&['Dalam pengantaran','Dalam penjemputan'].includes(order.status)&&<details><summary>Kunjungan gagal</summary><form onSubmit={e=>{e.preventDefault();void action('delivery-failed','Kunjungan dapat dijadwalkan kembali.',{note:new FormData(e.currentTarget).get('note')})}}>
      <label>Alasan gagal<input required name="note" maxLength={300}/></label><button disabled={busy}>Catat kunjungan gagal</button></form></details>}
    {!admin&&order.delivery&&['Menunggu jadwal','Menunggu pembayaran','Siap diantar'].includes(order.status)&&
      <form key={order.status} className="staff-form" onSubmit={event=>{
        event.preventDefault();
        const values=new FormData(event.currentTarget);
        void action(order.status==='Menunggu jadwal'?'confirm-pickup':order.status!=='Siap diantar'?'reschedule-pickup':'schedule-return','Jadwal tersimpan.',
          {courier:values.get('courier'),courierPhone:values.get('courierPhone'),scheduledAt:String(values.get('time'))+'+07:00'});
      }}><div className="staff-grid">
        <CourierFields initialName={order.status==='Siap diantar'?order.delivery.returnCourier:order.delivery.pickupCourier}
          initialPhone={order.status==='Siap diantar'?order.delivery.returnCourierPhone:order.delivery.pickupCourierPhone}/>
        <VisitTime shopId={order.shopId} orderId={order.id} config={visitConfig} label={order.status!=='Siap diantar'?'Jadwal penjemputan (WIB)':'Jadwal pengantaran (WIB)'} initial={order.status==='Menunggu jadwal'?wibInput(new Date(order.delivery.pickupAt)):''}/>
      </div><button disabled={busy}>{order.status==='Menunggu jadwal'?'Konfirmasi jadwal jemput':order.status!=='Siap diantar'?'Ubah jadwal jemput':'Jadwalkan pengantaran'}</button></form>}
    {!admin&&<VisitChange role="partner" order={order} config={visitConfig} busy={busy} submit={(value,fields)=>void action(value,'Usulan jadwal diperbarui.',fields)}/>}
    {!admin&&!order.delivery?.proposal&&order.status==='Siap dijemput'&&<button disabled={busy} onClick={()=>void action('pickup-dispatch','Kurir berangkat menjemput.')}>Mulai penjemputan</button>}
    {!admin&&order.status==='Dalam penjemputan'&&<button disabled={busy} onClick={()=>void action('pickup-received','Cucian diterima toko.')}>Cucian tiba di toko</button>}
    {!admin&&!order.delivery?.proposal&&order.status==='Terjadwal diantar'&&<button disabled={busy} onClick={()=>void action('return-dispatch','Kurir berangkat mengantar.')}>Mulai pengantaran</button>}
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
      {order.balance.progress?.map((s,i)=><p key={i}>{s.phase} · {s.note}</p>)}
      {order.balance.amount<0&&!order.balance.closedAt&&admin&&<form className="staff-form" onSubmit={e=>{e.preventDefault();void action('refund-progress','Status refund disimpan.',{amount:order.balance!.amount,...Object.fromEntries(new FormData(e.currentTarget))})}}><label>Tahap pengembalian dana<select name="phase"><option>Diproses</option><option>Gagal</option></select></label><label>Catatan untuk pelanggan<input name="note" required maxLength={200}/></label><button disabled={busy}>Perbarui status refund</button></form>}
      {order.balance.closedAt?<p>Diselesaikan · {order.balance.reference}</p>:<><p>Menunggu penyelesaian</p>
      {admin===(order.payment?.provider==='midtrans' && order.balance.amount<0)&&<form className="staff-form" onSubmit={e=>{
        e.preventDefault();void action('record-settlement','Penyelesaian tercatat.',{amount:order.balance!.amount,note:new FormData(e.currentTarget).get('note')});
      }}><label>Referensi setelah dana diserahkan<input required name="note" maxLength={120}/></label><button disabled={busy}>Catat penyelesaian</button></form>}</>}</section>}
    {order.payment?.provider==='midtrans'&&order.payment.status==='Lunas'&&<section className="staff-payout">
      <div className="staff-row"><strong>Pencairan mitra</strong><Badge value={payoutState(order)}/></div>
      {order.commissionRate !== undefined && <>
        {order.availableAmount>0 && <div className="staff-row"><span>Siap dicairkan</span><strong>{rupiah(order.availableAmount)}</strong></div>}
        {order.recoveryAmount>0 && <div className="staff-row"><span>Perlu ditagih kembali</span><strong>{rupiah(order.recoveryAmount)}</strong></div>}
        {order.payout && <div className="staff-row"><span>Sudah dicairkan</span><strong>{rupiah(order.payout.amount)}</strong></div>}
        <details className="staff-payout-breakdown">
          <summary>Rincian pencairan</summary>
          <dl>
            {admin && <><dt>Toko</dt><dd>{order.shopName}</dd></>}
            <dt>Tagihan</dt><dd>{rupiah(order.payment.amount)}</dd>
            <dt>Penyesuaian</dt><dd>{rupiah(order.adjustmentAmount)}</dd>
            <dt>Bruto akhir</dt><dd>{rupiah(order.grossAmount)}</dd>
            <dt>Komisi platform ({order.commissionRate.toLocaleString('id-ID')}%)</dt><dd>{rupiah(order.commissionAmount)}</dd>
            <dt>Bersih mitra</dt><dd>{rupiah(order.netAmount)}</dd>
            {order.payout && <>
              <dt>Waktu pencairan</dt><dd>{dateFormat.format(new Date(order.payout.at))} WIB</dd>
              <dt>Referensi</dt><dd>{order.payout.reference}</dd>
              {order.payout.destination && <><dt>Rekening tujuan</dt><dd>{order.payout.destination.bank} •••• {order.payout.destination.lastFour}</dd></>}
            </>}
          </dl>
        </details>
      </>}
      {payoutState(order)==='Siap dicairkan' && !destination && <p>Mitra perlu mengisi rekening pencairan di Toko saya.</p>}
      {admin&&destination&&payoutState(order)==='Siap dicairkan'&&<form className="staff-form" onSubmit={e=>{
        e.preventDefault();const form=new FormData(e.currentTarget);void action('record-payout','Pencairan tercatat.',{destination,amount:Number(form.get('amount')),note:form.get('note')});
      }}><p>Tujuan pencairan · {destination.bank} · {destination.number} · {destination.holder}</p><label>Nominal pencairan<input required name="amount" type="number" readOnly value={order.availableAmount}/></label>
      {order.payment.sandbox?<p>Simulasi lokal. Dana tidak dikirim ke bank.</p>:<label>Referensi transfer<input required name="note" maxLength={120}/></label>}<button disabled={busy}>{order.payment.sandbox?'Catat simulasi pencairan':'Catat pencairan'}</button></form>}</section>}
    {!admin&&['Siap diambil','Dalam pengantaran'].includes(order.status)&&<form className="staff-form" onSubmit={e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      const bags=Number(fields.get('bags')),bagCodes=fields.getAll('bagCodes');
      if(confirm('Cucian sudah diserahkan kepada pelanggan?'))void action('handover','Serah terima tercatat.',{bags,bagCodes});
    }}>{order.intake&&<><BagCheck key={order.id} id={order.id} count={order.intake.bags}/><label>Jumlah kantong diserahkan<input name="bags" type="number" min={1} required/></label></>}
    <button className="staff-primary" disabled={busy}>Catat serah terima</button></form>}
    {!admin&&!['Ditolak','Dibatalkan','Sudah diserahkan','Selesai'].includes(order.status)&&
      <details className="staff-status-note"><summary>Catatan untuk pelanggan</summary>
        <Field label="Catatan status (opsional)">
          <textarea value={statusNote} maxLength={300} rows={3} onChange={event=>setStatusNote(event.target.value)}/>
        </Field>
        <small>Catatan dikirim saat status pesanan diperbarui.</small>
      </details>}
    <OrderDetails id={order.id} revision={order.status+(order.delivery?.proposal?.id??'')} staff admin={admin}/>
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

    {!admin && (order.status==="Menunggu jadwal" || (order.status==="Diterima" && order.weightStatus==="declined") || ((!order.prepaid || (!order.delivery&&!order.payment) || order.payment?.status==="Lunas") && order.status === "Menunggu konfirmasi")) && <>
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
    {!admin&&order.status==='Diterima'&&!order.intake&&<details className="staff-intake"><summary>Penerimaan kantong</summary><form className="staff-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void action('intake','Penerimaan tercatat.',{bags:Number(f.get('bags')),condition:f.get('condition'),label:f.get('label')})}}>
      <label>Jumlah kantong<input type="number" min="1" max="1000" name="bags" required/></label><label>Label kantong<input name="label" defaultValue={order.id} required maxLength={100}/></label>
      <label>Kondisi awal<input name="condition" required maxLength={400}/></label><button disabled={busy}>Catat penerimaan</button></form></details>}
      {!order.intake&&<p className="staff-callout">Catat penerimaan kantong di atas untuk membuka Mulai proses.</p>}
      <button className="staff-primary" disabled={busy || needsWeighing || !order.intake}
        onClick={() => void action("process", "Pesanan mulai diproses.")}>Mulai proses</button>
    </>}
    {order.production?.map((p,i)=><p key={i}>{p.step} · {dateFormat.format(new Date(p.at))} WIB {p.machine} {p.rack}</p>)}
    {!admin&&order.status==='Diproses'&&<details><summary>Catat tahap produksi</summary>
      <form className="staff-form" onSubmit={e=>{e.preventDefault();void action('stage','Tahap dicatat.',Object.fromEntries(new FormData(e.currentTarget)))}}>
        <label>Tahap<select name="step">{['Pemilahan','Pencucian','Pengeringan','Penyetrikaan','Pengemasan','Pemeriksaan kualitas','Cuci ulang'].map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Mesin<input name="machine" maxLength={60}/></label><label>Rak<input name="rack" maxLength={60}/></label>
        <button disabled={busy}>Simpan tahap</button>
      </form></details>}
    {!admin && order.status === "Diproses" && <button className="staff-primary" disabled={busy}
      onClick={() => void action("finish", "Pesanan sudah selesai.")}>{order.delivery?'Siap diantar':'Siap diambil'}</button>}
  </article>;
}

// Entri antrean menyajikan ringkasan sebelum detail pesanan dibuka.
function OrderEntry({queue,...props}: Parameters<typeof OrderCard>[0] & {queue?:string}) {
  const {order,admin}=props;
  const returning=queue==="Pengantaran";
  const delivery=(returning || queue==="Penjemputan") && order.delivery;
  const payment=queue==="Pembayaran" ? order.payment : undefined;
  const time=delivery && (returning?delivery.returnAt:delivery.pickupAt);
  const courier=delivery && (returning?delivery.returnCourier:delivery.pickupCourier);
  return <details className="work-entry">
    <summary><span className="order-customer">{!admin && <span className="order-avatar" aria-hidden="true">{order.customerName.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('')}{order.customerPhoto && <img src={order.customerPhoto} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>}</span>}<span className="entry-person"><strong>{order.customerName}</strong><small>{order.id}{admin && ' · '+order.shopName} · {order.delivery?'Antar-jemput':'Antar sendiri'}</small>
      {delivery && <small>{time?(order.status==="Menunggu jadwal"?"Usulan · ":"")+dateFormat.format(new Date(time))+" WIB":"Belum dijadwalkan"} · {courier||"Belum ada kurir"}</small>}</span></span>
      <span className="entry-state"><Badge value={payment?.status ?? order.status}/>{payment?<small>{payment.bank}</small>:order.payment?.status==='Menunggu verifikasi' && <small>{admin?"Menunggu verifikasi mitra":"Periksa pembayaran"}</small>}</span>
      <strong className="entry-total">{rupiah(payment?.amount ?? order.total ?? order.estimatedTotal)}</strong><ChevronDown aria-hidden="true" size={16}/>
    </summary>
    <OrderCard {...props}/>
  </details>;
}

const historyDay = new Intl.DateTimeFormat("id-ID", {day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Jakarta"});
const historyMonth = new Intl.DateTimeFormat("id-ID", {month:"long",year:"numeric",timeZone:"Asia/Jakarta"});

type OrderSearch = {query:string; setQuery:(query:string)=>void};

// Riwayat memisahkan pesanan terdahulu dari daftar yang masih perlu ditangani.
function OrderHistory({orders,admin,busy,save,query,setQuery}: OrderSearch & {orders:Order[];admin:boolean;busy:boolean;save:Mutation}) {
  const [status,setStatus]=useState("");
  const [month,setMonth]=useState("");
  const sorted=[...orders].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const months=new Set<string>();
  const groups=new Map<string,Order[]>();
  let count=0;
  for(const order of sorted){
    const date=new Date(order.createdAt);
    const period=historyMonth.format(date);
    months.add(period);
    if((month && period!==month)||(status && order.status!==status))continue;
    const day=historyDay.format(date);
    if(!groups.has(day))groups.set(day,[]);
    groups.get(day)!.push(order);
    count++;
  }
  return <section className="staff-column history-view">
    <div className="staff-heading"><h2>Riwayat pesanan</h2><small aria-live="polite">{count} pesanan</small></div>
    <div className="history-filters">
      <Field label="Cari riwayat"><input type="search" placeholder={admin?"Pelanggan, nomor, atau toko":"Pelanggan atau nomor pesanan"} value={query} onChange={e=>setQuery(e.target.value)}/></Field>
      <Field label="Bulan pemesanan"><select value={month} onChange={e=>setMonth(e.target.value)}><option value="">Semua bulan</option>{Array.from(months,m=><option key={m}>{m}</option>)}</select></Field>
      <Field label="Status akhir"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">Semua status</option>{["Selesai","Sudah diserahkan","Ditolak"].map(s=><option key={s}>{s}</option>)}</select></Field>
    </div>
    {Array.from(groups,([day,entries])=><section className="history-day" key={day}>
      <h3>{day}</h3>{entries.map(order=><OrderEntry key={order.id} order={order} admin={admin} busy={busy} save={save}/>)}
    </section>)}
    {!count && <Empty title={orders.length||query?"Tidak ada hasil":"Belum ada riwayat"}>{orders.length||query?<button type="button" onClick={()=>{setQuery("");setStatus("");setMonth("")}}>Hapus filter</button>:"Pesanan selesai, diserahkan, dan ditolak akan tampil di sini."}</Empty>}
  </section>;
}

// Daftar ini meneruskan data dan callback ke setiap baris agar perubahan bisa memuat ulang daftar induk.
function OrderList({ orders, admin, busy, save, filter, setFilter, query, setQuery }: OrderSearch & { filter:string; setFilter:(s:string)=>void; orders: Order[]; admin: boolean; busy: boolean; save: Mutation }) {

  const filtered = query.trim() || filter !== "Semua";
  return <section className="staff-column"><div className="staff-heading"><h2>{admin ? "Pesanan platform" : "Pesanan toko"}</h2><small>{orders.length} pesanan</small></div>
    <div className="staff-grid"><Field label="Cari pesanan"><input type="search" value={query} placeholder={admin ? "Nomor pesanan atau toko" : "Nomor pesanan atau pelanggan"}
      onChange={event => setQuery(event.target.value)}/></Field>
      <Field label="Status pesanan"><select value={filter} onChange={event => setFilter(event.target.value)}>
        {["Semua","Menunggu jadwal","Siap dijemput","Dalam penjemputan","Siap diantar","Terjadwal diantar","Dalam pengantaran", "Menunggu pembayaran","Menunggu konfirmasi","Diterima","Diproses","Siap diambil",...(admin?closedStatuses:[])].map(s => <option key={s}>{s}</option>)}
      </select></Field></div>
    {orders.map(order => <OrderEntry key={order.id} order={order} admin={admin} busy={busy} save={save}/>)}
    {!orders.length && <Empty title={filtered ? "Pesanan tidak ditemukan" : "Belum ada pesanan"}>
      {filtered ? "Coba ganti kata pencarian atau pilihan status." : admin ? "Pesanan yang dibuat pelanggan akan tampil di sini." : "Pesanan pelanggan untuk toko Anda akan tampil di sini."}
    </Empty>}
  </section>;
}

// Pengelola memilih toko dari daftar mitra. Perubahan status memengaruhi ketersediaannya di direktori.
function Partners({ shops, busy, save }: { shops: Shop[]; busy: boolean; save: Mutation }) {
  const [query, setQuery] = useState("");
  const shown = shops.filter(shop => (shop.name + " " + shop.area).toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id")));
  return <section className="staff-column"><div className="staff-heading"><h2>Mitra laundry</h2></div>
    <Field label="Cari mitra"><input type="search" placeholder="Nama toko atau area" value={query} onChange={event => setQuery(event.target.value)}/></Field>
    {shown.map(shop => <details className="work-entry" key={shop.id}>
      <summary><span className="partner-identity"><img className="shop-thumbnail" src={shop.photo} alt=""/><span className="entry-person"><strong>{shop.name}</strong><small>{shop.area} · {shop.hours}</small></span></span>
        <Badge value={shop.active ? "Aktif" : shop.pendingReview?"Menunggu pemeriksaan":"Nonaktif"}/><ChevronDown size={16} aria-hidden="true"/>
      </summary>
      <div className="staff-card staff-column">
      {!shop.accounts?.length&&<small>Rekening pencairan belum diatur</small>}
      {!shop.services.some(s=>s.available)&&<small>Belum ada layanan tersedia</small>}
      <div className="staff-row"><p className="staff-muted">{shop.address}</p>
        <button className="staff-secondary" disabled={busy} onClick={async () => {
          const verb=shop.active?'Nonaktifkan':'Aktifkan';
          if(await confirmAction(verb+' '+shop.name+'?',shop.active?'Pesanan baru akan dihentikan. Riwayat tetap tersedia.':'Pelanggan dapat memesan di toko ini kembali.', 'Ya, '+verb.toLowerCase()))
            await save("/shops/" + shop.id + "/active", "PATCH", { active: !shop.active }, "Status mitra sudah diperbarui.");
        }}>{shop.active ? "Nonaktifkan" : "Aktifkan"} toko</button></div>
    </div></details>)}
    {!shown.length && <Empty title="Mitra tidak ditemukan">Coba cari dengan nama toko atau area lain.</Empty>}
  </section>;
}

export default function Staff({ user, onChange, shopPage }: WorkspaceProps) {
  if(user.role==='admin' && user.scopes && !user.scopes.some(s=>['partners','support','finance','access'].includes(s)))
    return <section><h1>Ruang admin</h1><a href="#pengaturan">Pengaturan akun</a></section>;
  return <Workspace key={user.id || user.role + (user.shopId || "")} user={user} onChange={onChange} shopPage={shopPage}/>;
}

// Pusat state ruang kerja. Telusuri sumber data di sini jika angka kartu dan daftar berbeda.
function Workspace({ user, onChange, shopPage }: WorkspaceProps) {
  const admin = user.role === "admin";
  const [orderFilter,setOrderFilter]=useState("Semua");
  const [pendingOnly,setPendingOnly]=useState(true);
  const [bank,setBank]=useState('');
  const [payoutStore,setPayoutStore]=useState('');
  const [payoutFilter,setPayoutFilter]=useState("Semua");
  const allowed=(scope:string)=>!admin||!user.scopes||user.scopes.includes(scope);
  const canSeeOrders=allowed('support')||allowed('finance');
  // Tab awal mengikuti izin staf. Bandingkan dengan visibleSections saat menambah menu admin.
  const [workspaceTab, setWorkspaceTab] = useState(admin ? (allowed('partners')?'Mitra laundry':allowed('finance')?'Pencairan Mitra':allowed('support')?'Bantuan pesanan':'Akses pengguna') : 'Pesanan');
  const tab = shopPage ? "Toko saya" : workspaceTab;
  function setTab(name: string) {
    if (!admin && name === "Toko saya") {
      location.hash = "toko-saya";
      return;
    }
    setWorkspaceTab(name);
    if (shopPage) location.hash = "ruang";
  }
  const [cursor,setCursor]=useState(""),[search,setSearch]=useState("");
  const [data, setData] = useState<{ shops: Shop[]; orders: Order[];next:string|null;summary:Totals[] } | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const sequence = useRef(0);
  const shopCache=useRef<{at:number;shops:Shop[]}|null>(null);
  const refresh = useCallback(async (force=false) => {
    // Setiap refresh mendapat nomor urut. Respons lambat harus diabaikan jika pengguna sudah pindah tab.
    const id = ++sequence.current;
    const params=new URLSearchParams({page:'1',queue:tab,before:cursor,q:search.trim(),status:tab==='Pesanan'?orderFilter:'Semua',pending:pendingOnly?'1':'0',payout:payoutFilter,shop:payoutStore,bank});
    // Jalankan permintaan independen bersamaan. Cache toko mengurangi pembacaan katalog berulang.
    const [shops,page,summary]=await Promise.all([(!force&&shopCache.current&&Date.now()-shopCache.current.at<60000?shopCache.current.shops:request<Shop[]>('/shops')),(['Pesanan','Riwayat','Bantuan pesanan','Pencairan Mitra','Pembayaran','Penjemputan','Pengantaran','Meja timbang'].includes(tab)?request<{orders:Order[];next:string|null}>('/orders?'+params):{orders:[],next:null}),canSeeOrders?request<Totals[]>('/orders?summary=1'):[]]);
    if (sequence.current === id){
      if(shopCache.current?.shops!==shops)shopCache.current={at:Date.now(),shops};
      setData({shops,...page,summary});
    }
  }, [tab,cursor,search,orderFilter,pendingOnly,payoutFilter,payoutStore,bank,canSeeOrders]);
  useEffect(() => {
    let active = true;
    const update = () => {
      if (!document.hidden && !running.current) void refresh().catch(error => {
        if (active) setNotice({ error: true, text: messageOf(error) });
      });
    };
    update();
    // Penyegaran berkala mengambil perubahan dari perangkat lain saat dashboard terbuka.
    const timer = window.setInterval(update, 20000);
    window.addEventListener("focus", update);
    return () => { active = false; sequence.current++; window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, [refresh]);
  const save: Mutation = async (path, method, body, text) => {
    // Ref diperiksa sebelum menunggu respons agar dua klik cepat tidak mengirim dua mutasi.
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
  // Cocokkan shopId pada akun mitra dengan toko yang akan dikelola.
  const shop = data?.shops.find(s => s.id === user.shopId);
  const payments = (data?.orders || []).filter(o=>o.payment);
  const waiting = payments.filter(o=>o.payment?.status==='Menunggu verifikasi').sort((a,b)=>
    (a.payment?.reportedAt || a.createdAt).localeCompare(b.payment?.reportedAt || b.createdAt));
  const [catalogShop,setCatalogShop]=useState("");
  const managedShop=data?.shops.find(s=>s.id===catalogShop) ?? data?.shops[0];
  // Bedakan pembayaran yang ditangani penyedia dengan penyaringan pencairan per toko.
  const allCentral=payments.filter(o=>o.payment?.provider==='midtrans' && o.payment.status==='Lunas');
  const centralPayments=allCentral.filter(o=>!payoutStore || o.shopId===payoutStore);
  const shownPayouts=centralPayments.filter(o=>payoutFilter==="Semua" || payoutState(o)===payoutFilter);

  const sections: [string, [string, typeof Store][]][] = admin ? [
    ["Mitra", [["Mitra laundry",Store],["Katalog mitra",Tags],["Rekap toko",ChartNoAxesColumn]]],
    ["Pengguna", [["Akses pengguna",Users],["Permintaan privasi",ShieldCheck]]],
    ["Operasional", [["Pemeriksaan operasional",Activity]]],
    ["Keuangan", [["Ringkasan operasional",ChartNoAxesColumn],["Pencairan Mitra",ReceiptText],["Pembayaran",ReceiptText],["Laporan penjualan",ChartNoAxesColumn]]],
    ["Pengawasan", [["Moderasi ulasan",ClipboardList],["Bantuan pesanan",ClipboardList],["Pesanan",ClipboardList],["Riwayat",History],["Log aktivitas",ClipboardList]]]
  ] : [
    ["Operasional", [["Bantuan pesanan",ClipboardList],["Pesanan",ClipboardList],["Penjemputan",Truck],["Meja timbang",Scale],["Pengantaran",PackageCheck],["Riwayat",History]]],
    ["Keuangan", [["Ringkasan operasional",ChartNoAxesColumn],["Pembayaran",ReceiptText],["Pencairan Mitra",ReceiptText],["Laporan penjualan",ChartNoAxesColumn]]],
    ["Toko", [["Kurir toko",Truck],["Sumber daya",Tags],["Layanan dan harga",Tags],["Toko saya",Store]]]
  ];
  if (admin && !user.scopes) {
    sections.find(([name])=>name==='Keuangan')?.[1].push(['Pengaturan Komisi',Scale]);
  }
  // Penyaringan grup menu membantu navigasi. Hak akses sebenarnya tetap diputuskan oleh API.
  const visibleSections = sections.filter(([group]) => {
    if (!admin) return true;
    if (group === 'Operasional') return canSeeOrders;
    if (group === 'Pengguna') return allowed('access');
    return allowed(group === 'Mitra' ? 'partners' : group === 'Keuangan' ? 'finance' : 'support');
  });
  function chooseSection(name:string){
    setCursor("");setSearch("");setOrderFilter("Semua");setTab(name);setNotice(null);
  }
  // Saat kata pencarian berganti, hasil harus disesuaikan dengan filter baru.
  function searchOrders(value:string) {
    setCursor("");
    setSearch(value);
  }
  // Satu pesanan dapat berpindah antrean ketika status penjemputan atau pengantaran berubah.
  const queueStatuses=tab==="Penjemputan"?["Menunggu jadwal","Menunggu pembayaran","Menunggu konfirmasi","Siap dijemput","Dalam penjemputan"]:["Siap diantar","Terjadwal diantar","Dalam pengantaran"];
  const deliveryQueue=(data?.orders??[]).filter(o=>o.delivery&&queueStatuses.includes(o.status))
    .sort((a,b)=>tab==="Pengantaran"?(a.delivery!.returnAt??"").localeCompare(b.delivery!.returnAt??""):Date.parse(a.delivery!.pickupAt)-Date.parse(b.delivery!.pickupAt));
  const weighing = data?.orders.filter(order => order.status === "Diterima" && ["none","declined"].includes(order.weightStatus) && order.items.some(item => item.unit === "kg")) ?? [];
  const history = data?.orders.filter(order => closedStatuses.includes(order.status)) ?? [];
  // Hitung prioritas dari data yang tersedia sesuai peran pengguna.
  const priorities=data ? (admin ? [
        {name:"Siap dicairkan",value:data.summary.reduce((n,r)=>n+r.payable,0),to:"Pencairan Mitra"},
      ] : [
        {name:"Pesanan menunggu konfirmasi",value:data.summary.reduce((n,r)=>n+r.confirmation,0),to:"Pesanan"},
        {name:"Siap ditimbang",value:data.summary.reduce((n,r)=>n+r.weighing,0),to:"Meja timbang"},
        {name:"Transfer perlu verifikasi",value:data.summary.reduce((n,r)=>n+r.waiting,0),to:"Pembayaran"}
      ]).filter(item=>item.value>0&&(!admin||allowed('finance'))).slice(0,2) : [];
  return <PayoutShops.Provider value={data?.shops ?? []}><VisitConfig.Provider value={shop?.delivery}><section className="staff" data-role={admin ? "admin" : "mitra"}>
    <header className="staff-hero"><div>
      <span className="staff-role">{admin ? (user.scopes ? "Ruang Admin" : "Super Admin") : "Ruang Mitra"}</span>
      <h1>{admin ? "Operasional platform" : shop?.name || "Toko saya"}</h1>
      {!admin && shop?.area && <small>{shop.area}{shop.area === "Surabaya" ? "" : " · Surabaya"}</small>}
    </div>
      {data && <dl className="workspace-stats">
        {admin && allowed('partners') && <div><dt>Toko aktif</dt><dd>{data.shops.filter(s=>s.active).length} / {data.shops.length}</dd></div>}
        {canSeeOrders && <><div><dt>Total pesanan</dt><dd>{data.summary.reduce((n,r)=>n+r.total,0)}</dd></div>
        <div><dt>Selesai</dt><dd>{data.summary.reduce((n,r)=>n+r.completed,0)}</dd></div></>}
        {!admin && shop && <div><dt>Status toko</dt><dd>{shop.active?'Aktif':shop.pendingReview?'Ditinjau':'Nonaktif'}</dd></div>}
      </dl>}
    </header>
    {data && allowed('finance') && <details className="staff-details">
      <summary>Ringkasan keuangan · semua periode</summary>
      <p>Bruto Midtrans {rupiah(data.summary.reduce((n,r)=>n+r.gross,0))} · Refund dan penyesuaian {rupiah(data.summary.reduce((n,r)=>n+r.adjustments,0))}</p>
      <FinanceTotals rows={data.summary}/>
    </details>}
    {priorities.length>0 && <div className="work-priorities" aria-label="Akses cepat">
      {priorities.map(item=><button key={item.name} onClick={()=>{setCursor("");setSearch("");setPendingOnly(true);setTab(item.to);setNotice(null);if(item.to==="Pencairan Mitra"){setPayoutStore("");setPayoutFilter("Siap dicairkan")}setOrderFilter(!admin && item.to==="Pesanan"?"Menunggu konfirmasi":"Semua")}}><span>{item.name}</span><strong>{item.value}</strong><ArrowUpRight size={17}/></button>)}
    </div>}
    <div className="staff-layout"><nav className="staff-nav" aria-label={admin ? "Navigasi admin" : "Navigasi mitra"}>
      <select className="mobile-work-menu" aria-label={admin?"Menu admin":"Menu mitra"} value={tab} onChange={e=>chooseSection(e.target.value)}>
        {visibleSections.map(([group,items])=><optgroup key={group} label={group}>{items.map(([name])=><option key={name}>{name}</option>)}</optgroup>)}
      </select>
      {visibleSections.map(([group,items])=><Fragment key={group}><span className="staff-nav-group">{group}</span>{items.map(([name,Icon]) =>
        <button key={name} aria-current={tab === name ? "page" : undefined} onClick={() => chooseSection(name)}><Icon size={19} aria-hidden="true"/>{name}</button>)}</Fragment>)}
    </nav><div key={tab} className={tab==='Moderasi ulasan'?'staff-column':'staff-column scroll-panel'}
      role="region" aria-label={tab} tabIndex={tab==='Moderasi ulasan'?undefined:0}>
      {data&&tab==="Bantuan pesanan"&&<section><h2>Bantuan pesanan</h2>{!data?.orders.some(o=>o.support?.open)&&<p>Belum ada laporan terbuka.</p>}{data?.orders.filter(o=>o.support?.open).map(o=><OrderEntry key={o.id} order={o} admin={admin} busy={busy} save={guardedSave}/>)}</section>}
      {data&&['Pesanan','Riwayat','Bantuan pesanan','Pencairan Mitra','Pembayaran','Penjemputan','Pengantaran','Meja timbang'].includes(tab)&&<>
      {tab!=="Pesanan" && tab!=="Riwayat" && <label className="staff-field">Cari di seluruh antrean<input type="search" value={search} onChange={e=>searchOrders(e.target.value)}/></label>}
      {cursor&&<button onClick={()=>setCursor('')}>Halaman pertama</button>}{data.next&&<button onClick={()=>setCursor(data.next!)}>Halaman berikutnya</button>}</>}
      {data&&allowed('finance')&&tab==='Ringkasan operasional'&&<Metrics shopName={admin?undefined:data.shops.find(s=>s.id===user.shopId)?.name} shops={admin?data.shops:undefined}/>}
      {data&&!admin&&tab==='Kurir toko'&&<section><h2>Kurir toko</h2><DriverList/></section>}
      {data&&!admin&&tab==='Sumber daya'&&<section><h2>Sumber daya</h2><Resources/></section>}
      {notice && <p className="staff-notice" role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      {!data && (!notice ? <p role="status">Memuat ruang kerja…</p> : <button className="staff-secondary" onClick={() => {
        setNotice(null); void refresh().catch(error => setNotice({ error: true, text: messageOf(error) }));
      }}>Coba lagi</button>)}
      {admin && allowed('access') && tab === "Akses pengguna" && <AccountAccess onChange={() => {void refresh(true).catch(error => setNotice({error:true,text:messageOf(error)})); onChange?.()}}/>}
      {admin && allowed('access') && tab === "Permintaan privasi" && <PrivacyRequests/>}
      {admin && canSeeOrders && tab === "Pemeriksaan operasional" && <Operations/>}
      {admin&&allowed('support')&&tab==='Moderasi ulasan'&&<Moderation/>}
      {admin&&allowed('finance')&&tab==='Ringkasan operasional'&&<ConversionReport/>}
      {admin && tab === "Log aktivitas" && <ActivityLog/>}
      {admin && !user.scopes && tab==='Pengaturan Komisi' && <CommissionSettings/>}
      {data && tab === "Laporan penjualan"  && <SalesReport shopName={admin?undefined:data.shops.find(s=>s.id===user.shopId)?.name} shops={admin?data.shops:undefined}/>}
      {data && tab === "Pencairan Mitra" && <section className="staff-column">
        <h2>Pencairan Mitra</h2>
        {admin&&allowed('finance')&&<Reconciliation/>}
        {admin&&<label className="staff-field">Toko mitra<select value={payoutStore} onChange={e=>{setCursor('');setPayoutStore(e.target.value)}}>
          <option value="">Semua toko</option>{data.shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <div className="sales-totals"><div>Pembayaran pelanggan · bruto<strong>{rupiah(data.summary.filter(r=>!payoutStore||r.shop_id===payoutStore).reduce((sum,r)=>sum+r.gross,0))}</strong></div>
          <div>Refund dan penyesuaian<strong>{rupiah(data.summary.filter(r=>!payoutStore||r.shop_id===payoutStore).reduce((sum,r)=>sum+r.adjustments,0))}</strong></div></div>
        <FinanceTotals rows={data.summary.filter(r=>!payoutStore||r.shop_id===payoutStore)}/>
        <Field label="Metode pembayaran dalam daftar"><select value={bank} onChange={e=>{setCursor('');setBank(e.target.value)}}>
          <option value="">Semua metode</option>{['QRIS','GoPay','BNI','BCA','BRI','Mandiri'].map(name=><option key={name}>{name}</option>)}
        </select></Field>
        <Field label="Status pencairan"><select value={payoutFilter} onChange={e=>{setCursor('');setPayoutFilter(e.target.value)}}>
          {["Semua","Siap dicairkan","Belum memenuhi syarat","Sudah ditransfer"].map(state=><option key={state}>{state}</option>)}</select></Field>
        {shownPayouts.length?shownPayouts.map(o=><details className="staff-details" key={o.id}>
          <summary>{o.shopName} · {o.id} · {payoutState(o)}</summary>
          {payoutState(o)==="Belum memenuhi syarat" && <p>{o.support?.open?"Selesaikan laporan di Bantuan pesanan.":o.status==="Ditolak"?"Pesanan ditolak.":o.balance&&!o.balance.closedAt?"Selisih biaya masih terbuka.":o.status==='Sudah diserahkan'?'Menunggu konfirmasi atau akhir masa sanggah.':!closedStatuses.includes(o.status)?"Menunggu penyelesaian pesanan.":"Tidak ada nominal yang dapat dicairkan."}</p>}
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
          return <article key={store.id}><img className="shop-thumbnail" src={store.photo} alt=""/><div><h3>{store.name}</h3><small>{store.area}</small></div>
            <dl><dt>Pesanan</dt><dd>{summary?.total??0}</dd><dt>Selesai</dt><dd>{summary?.completed??0}</dd></dl>
          </article>;
        })}</div>
      </section>}
      {data && tab === "Riwayat" && <OrderHistory query={search} setQuery={searchOrders} orders={history} admin={admin} busy={busy} save={guardedSave}/>}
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
      {data && tab === "Pesanan" && <OrderList query={search} setQuery={searchOrders} filter={orderFilter} setFilter={value=>{setCursor("");setOrderFilter(value)}} orders={admin?data.orders:data.orders.filter(o=>!closedStatuses.includes(o.status))} admin={admin} busy={busy} save={guardedSave}/>}
      {admin && data && tab === "Mitra laundry" && <Partners shops={data.shops} busy={busy} save={guardedSave}/>}
      {admin && data && tab === "Katalog mitra" && <section className="staff-column"><h2>Katalog mitra</h2><Field label="Pilih toko"><select value={managedShop?.id || ""} onChange={e=>setCatalogShop(e.target.value)}>{data.shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>{managedShop && <Catalog admin key={managedShop.id} shop={managedShop} busy={busy} save={guardedSave}/>}</section>}
      {shop && tab === "Toko saya" && <><ShopProfile key={shop.id} shop={shop} busy={busy} save={guardedSave}/><ShopAccountSettings/></>}
      {shop && tab === "Layanan dan harga" && <Catalog shop={shop} busy={busy} save={guardedSave}/>}
    </div></div>
  </section></VisitConfig.Provider></PayoutShops.Provider>;
}
