export const banks = ['BNI','BCA','Mandiri'] as const;
export type Bank = typeof banks[number];
export type Destination = {bank:Bank;holder:string;number:string};
export type Payment = Destination & {status:'Menunggu transfer'|'Menunggu verifikasi'|'Lunas';amount:number};
export function BankLogos(){
 return <div className="bank-logos" aria-label="Pilihan bank">{banks.map(bank=><span key={bank}><img src={'/images/bank-'+bank.toLowerCase()+'.svg'} alt={bank}/></span>)}</div>
}
export function TransferDetails({payment}:{payment:Payment}){
 return <div className="transfer-details"><strong>{payment.bank} · {payment.status}</strong><div>{payment.number} · {payment.holder}</div><div>Tagihan {new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(payment.amount)}</div></div>
}
