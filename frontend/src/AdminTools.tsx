import {confirmAction} from './confirmAction';
import {useEffect, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {api, errorText, type User} from './api';

type Account = User & {suspended:boolean};
type PrivacyRequest = {id:string; username:string; kind:string; note:string; response:string|null};

// Hook bersama untuk memuat data admin. Perhatikan kondisi active saat pengguna berpindah halaman sebelum respons datang.
function useAdminData<T>(path:string) {
  const [data,setData] = useState<T>();
  const [busy,setBusy] = useState(true);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [revision,setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    api<T>(path).then(result => {
      if (active) setData(result);
    }).catch(err => {
      if (active) setError(errorText(err));
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false };
  }, [path,revision]);

  function refresh() {
    setRevision(n => n+1);
  }

  async function submit(url:string, body:object, message:string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(url,'PATCH',body);
      setNotice(message);
      setData(undefined);
      refresh();
      return true;
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
      return false;
    }
  }

  const feedback = <>
    {busy && <p role="status">Memproses…</p>}
    {notice && <p role="status" className="staff-notice">{notice}</p>}
    {error && <p role="alert">{error} <button className="staff-secondary" onClick={refresh}>Muat ulang</button></p>}
  </>;
  return {data,busy,feedback,refresh,submit};
}

export function AccountAccess({onChange}:{onChange:()=>void}) {
  const {data,busy,feedback,submit} = useAdminData<Account[]>('/api/accounts?managed=1');
  // Kata pencarian disimpan sebagai state agar daftar mengikuti input tanpa mengirim formulir.
  const [query,setQuery] = useState('');
  const [role,setRole] = useState('');
  const [status,setStatus] = useState('');
  const search = query.trim().toLowerCase();
  const accounts = data?.filter(a => a.role !== 'admin' && (!role || role === a.role)
    && (!status || a.suspended === (status === 'frozen'))
    && (a.name+' @'+a.username).toLowerCase().includes(search));

  return <section className="staff-column">
    <div className="staff-heading"><h2>Akses pengguna</h2><span>{accounts?.length ?? 0} akun</span></div>
    <div className="account-filters">
      <label className="staff-field">Cari akun<input type="search" placeholder="Nama atau username" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label className="staff-field">Peran<select value={role} onChange={e=>setRole(e.target.value)}>
        <option value="">Semua peran</option><option value="customer">Pelanggan</option><option value="partner">Mitra</option>
      </select></label>
      <label className="staff-field">Status akses<select value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="">Semua status</option><option value="active">Aktif</option><option value="frozen">Dibekukan</option>
      </select></label>
    </div>
    {feedback}
    {accounts?.length === 0 && <p>Tidak ada akun yang cocok.</p>}
    <div className="account-list">
      {accounts?.map(account => <details key={account.id} className="work-entry">
        <summary>
          <span className="entry-person"><strong>{account.name}</strong><small>@{account.username} · {account.role==='partner'?'Mitra':'Pelanggan'}</small></span>
          <span className="access-state" data-frozen={account.suspended}>{account.suspended?'Dibekukan':'Aktif'}</span>
          <ChevronDown size={16} aria-hidden="true"/>
        </summary>
        <form className="staff-card staff-form" onSubmit={async e=>{
          e.preventDefault();
          const reason = new FormData(e.currentTarget).get('reason');
          if(!account.suspended && !await confirmAction('Bekukan akun @'+account.username+'?', 'Semua sesi akun ini akan berakhir.'+(account.role==='partner'?' Toko mitra juga akan dinonaktifkan.':''), 'Ya, bekukan'))return;
          const done = await submit('/api/accounts/'+account.id+'/suspended',
            {suspended:!account.suspended,reason},
            'Akses @'+account.username+(account.suspended?' dipulihkan.':' dibekukan.'));
          if (done) onChange();
        }}>
          {!account.suspended && <p>Semua sesi akun ini akan berakhir.{account.role==='partner' && ' Toko mitra juga akan dinonaktifkan.'}</p>}
          <label className="staff-field">Alasan perubahan akses<input name="reason" required maxLength={200}/></label>
          <button className={account.suspended?'staff-primary':'staff-danger'} disabled={busy}>{account.suspended?'Pulihkan akses':'Bekukan akun'}</button>
        </form>
      </details>)}
    </div>
  </section>;
}

export function PrivacyRequests() {
  const {data,busy,feedback,submit} = useAdminData<PrivacyRequest[]>('/api/privacy-requests');
  return <section className="staff-column">
    <h2>Permintaan privasi</h2>
    {feedback}
    {data?.length===0 && <p>Belum ada permintaan bantuan akun atau privasi.</p>}
    {data?.map(r=><article className="staff-card staff-column" key={r.id}>
      <h3>{r.kind} · @{r.username}</h3><p>{r.note}</p>
      {r.response ? <p>Selesai · {r.response}</p> : <form className="staff-form" onSubmit={e=>{
        e.preventDefault();
        void submit('/api/privacy-requests/'+r.id,Object.fromEntries(new FormData(e.currentTarget)),'Penyelesaian dicatat.');
      }}>
        <label className="staff-field">Tindakan yang sudah dilakukan<textarea required name="response" maxLength={600}/></label>
        <button className="staff-primary" disabled={busy}>Catat penyelesaian</button>
      </form>}
    </article>)}
  </section>;
}

const checks = {
  gateway:'Tagihan Midtrans tertahan lebih dari sehari',
  transfers:'Transfer menunggu verifikasi lebih dari sehari',
  approvals:'Persetujuan timbang lebih dari sehari',
  late:'Cucian terlambat',
  notifications:'Notifikasi gagal terkirim'
};

export function Operations() {
  const {data,busy,feedback,refresh} = useAdminData<Record<string,number>>('/api/operations');
  return <section className="staff-column">
    <h2>Pemeriksaan operasional</h2>
    {feedback}
    {data && Object.entries(checks).map(([key,label])=>
      <div className="staff-row staff-card" key={key}><span>{label}</span><strong>{data[key]}</strong></div>)}
    <button disabled={busy} className="staff-secondary" onClick={refresh}>Perbarui pemeriksaan</button>
  </section>;
}
