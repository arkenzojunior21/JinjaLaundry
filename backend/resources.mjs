import {randomUUID} from 'node:crypto';
import {cleanText,fail} from './domain.mjs';

const labels={stock:'Stok',machine:'Mesin',rack:'Rak',team:'Anggota tim'};

function amount(value){
  if(!Number.isFinite(value)||value<0||value>1000000||Number(value.toFixed(3))!==value)
    fail(422,'Jumlah harus antara 0 dan 1.000.000 dengan maksimal tiga angka desimal.');
  return value;
}

function details(kind,body){
  if(kind==='stock')return {
    quantity:amount(body.quantity),minimum:amount(body.minimum),unit:cleanText(body.unit,'satuan',20)
  };
  const options={
    machine:['Tersedia','Dipakai','Perawatan'],
    rack:['Kosong','Terisi'],
    team:['Bertugas','Libur']
  };
  if(!options[kind].includes(body.status))fail(422,'Periksa status.');
  const assignment=body.assignment?cleanText(body.assignment,'penugasan',160):'';
  if((body.status==='Terisi'||body.status==='Dipakai')&&!assignment)fail(422,'Cantumkan pesanan atau penggunaan.');
  if(['Kosong','Tersedia'].includes(body.status)&&assignment)fail(422,'Kosongkan penggunaan atau ubah status.');
  const doc={status:body.status,assignment};
  if(kind==='team')doc.role=cleanText(body.role,'peran',60);
  return doc;
}

function describe({kind,name,doc}){
  const value=kind==='stock'?doc.quantity+' '+doc.unit+' (minimum '+doc.minimum+')':
    [doc.role,doc.status,doc.assignment].filter(Boolean).join(' · ');
  return [labels[kind],name,value].join(' · ');
}

// shopId berasal dari sesi mitra. Revisi menghindari penimpaan stok dari formulir lama.
export async function resources(client,shopId,method,id,body,recordActivity){
  if(!shopId)fail(403,'Toko mitra diperlukan.');
  if(method==='GET'&&!id){
    const {rows}=await client.query("SELECT id,kind,name,doc,revision FROM shop_resources WHERE shop_id=$1 AND kind<>'courier' ORDER BY kind,lower(name)",[shopId]);
    return rows.map(({doc,...row})=>({...row,...doc}));
  }
  if(id?!['PATCH','DELETE'].includes(method):method!=='POST')fail(405,'Metode tidak tersedia.');
  let previous;
  if(id){
    if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))fail(404,'Data tidak ditemukan.');
    previous=(await client.query("SELECT kind,name,doc,revision FROM shop_resources WHERE id=$1 AND shop_id=$2 AND kind<>'courier' FOR UPDATE",[id,shopId])).rows[0];
    if(!previous)fail(404,'Data tidak ditemukan.');
    if(body.revision!==previous.revision)fail(409,'Data telah berubah. Muat ulang sebelum menyimpan.');
    if(method==='DELETE'){
      await client.query('DELETE FROM shop_resources WHERE id=$1 AND shop_id=$2',[id,shopId]);
      await recordActivity(shopId,'Hapus · '+describe(previous));
      return {id};
    }
  }
  const kind=previous?.kind??body.kind;
  if(typeof kind!=='string'||!Object.hasOwn(labels,kind))fail(422,'Periksa kategori.');
  const name=cleanText(body.name,'nama',80);
  const doc=details(kind,body);
  const key=id??randomUUID();
  const revision=(previous?.revision??0)+1;
  try{
    if(previous)await client.query('UPDATE shop_resources SET name=$3,doc=$4,revision=$5 WHERE id=$1 AND shop_id=$2',[key,shopId,name,doc,revision]);
    else await client.query('INSERT INTO shop_resources(id,shop_id,kind,name,doc) VALUES($1,$2,$3,$4,$5)',[key,shopId,kind,name,doc]);
  }catch(error){
    if(error.code==='23505')fail(409,'Nama sudah digunakan dalam kategori ini.');
    throw error;
  }
  const action=previous?'Ubah · '+describe(previous)+' → ':'Tambah · ';
  await recordActivity(shopId,action+describe({kind,name,doc}));
  return {id:key,kind,name,revision,...doc};
}
