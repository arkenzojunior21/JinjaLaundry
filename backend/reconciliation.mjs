import {fail} from './domain.mjs';

function discrepancy(payment,amount,start,end){
  if(amount===null)return 'Hanya di JINJA';
  if(payment.status!=='Lunas')return 'Belum lunas di JINJA';
  if(amount!==payment.amount)return 'Nominal berbeda';
  const verified=Date.parse(payment.verifiedAt);
  if(!(verified>=start&&verified<end))return 'Tanggal verifikasi berbeda';
  return null;
}

export async function reconcileStatement(client,{day,statement}){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))fail(422,'Pilih tanggal laporan yang valid.');
  const start=new Date(day+'T00:00:00+07:00');
  const end=new Date(start.getTime()+86400000);
  if(!Number.isFinite(+start)||
     new Date(+start+7*3600000).toISOString().slice(0,10)!==day)fail(422,'Pilih tanggal laporan yang valid.');
  if(typeof statement!=='string'||Buffer.byteLength(statement)>500000)fail(422,'Ukuran CSV maksimal 500 KB.');
  const lines=statement.trim().split(/\r?\n/);
  if(lines.shift()?.trim()!=='order_id,gross_amount')fail(422,'Header CSV harus order_id,gross_amount.');
  if(lines.length>5000)fail(422,'Satu laporan maksimal 5.000 transaksi.');
  const amounts=new Map();
  for(const [i,line] of lines.entries()){
    const match=/^([\w.-]{1,120}),([1-9]\d{0,13})(?:\.00)?$/.exec(line.trim());
    if(!match)fail(422,'Format referensi atau nominal salah di baris '+(i+2)+'.');
    if(amounts.has(match[1]))fail(422,'Referensi ganda di baris '+(i+2)+'.');
    amounts.set(match[1],Number(match[2]));
  }
  const {rows}=await client.query(`SELECT id,doc->'payment' AS payment FROM orders
    WHERE doc->'payment'->>'provider'='midtrans' AND doc->'payment'->>'sandbox'='true'
      AND (doc->'payment'->>'reference'=ANY($1::text[]) OR
        (doc->'payment'->>'status'='Lunas' AND (doc->'payment'->>'verifiedAt')::timestamptz >= $2
        AND (doc->'payment'->>'verifiedAt')::timestamptz < $3))
    ORDER BY id`,[[...amounts.keys()],start,end]);
  const differences=[];
  let matched=0;
  for(const {payment:p} of rows){
    const amount=amounts.get(p.reference)??null;
    amounts.delete(p.reference);
    const issue=discrepancy(p,amount,start,end);
    if(issue)differences.push({reference:p.reference,statement:amount,internal:p.amount,issue});
    else matched++;
  }
  for(const [reference,amount] of amounts)differences.push({reference,statement:amount,internal:null,issue:'Hanya di laporan'});
  return {matched,differences};
}
