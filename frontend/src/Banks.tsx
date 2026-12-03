export const banks = ['BNI','BCA','Mandiri'] as const;
export type Bank = typeof banks[number];
export type Destination = {bank:Bank;holder:string;number:string};
export type Payment = Omit<Destination,"bank"> & {bank:Bank|"QRIS";qr?:string;demo?:boolean} & {provider?:'midtrans';sandbox?:boolean;reference?:string;reviewNote?:string;reportedAt?:string;verifiedAt?:string;status:'Menunggu transfer'|'Menunggu verifikasi'|'Lunas'|'Kedaluwarsa';amount:number};
export function BankLogos(){
 return <div className="bank-logos" aria-label="Pilihan bank">{banks.map(bank=><span key={bank}><img src={'/images/bank-'+bank.toLowerCase()+'.svg'} alt={bank}/></span>)}</div>
}
export function TransferDetails({payment}:{payment:Payment}){
 return <div className="transfer-details"><strong>{payment.bank} · {payment.status}</strong>{payment.sandbox&&<p>QRIS sandbox · transaksi uji, tanpa dana nyata.</p>}{payment.demo?<p>Simulasi demo · jangan kirim uang.</p>:<div>{payment.qr&&<img width="180" alt="Kode QRIS toko" src={payment.qr}/>}<p>{[payment.number,payment.holder].filter(Boolean).join(" · ")}</p></div>}<div>Tagihan {new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(payment.amount)}</div></div>
}
