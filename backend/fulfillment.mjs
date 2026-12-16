// Durasi hari dihitung sebagai hari kalender. SLA jam/menit mengikuti jam kerja WIB.
export function duration(text){
  const m=/^(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?\s*(menit|jam|hari)$/i.exec(String(text).trim());
  if(!m || !+m[1] || +(m[2]??m[1])<+m[1])return null;
  const unit=m[3].toLowerCase(),factor={menit:1,jam:60,hari:1440}[unit];
  return {min:+m[1]*factor,max:+(m[2]??m[1])*factor,calendar:unit==='hari'};
}

export function deadline(items,at,calendar={}){
  const offset=7*3600000,day=86400000;
  const holidays=new Set((calendar.holidays||'').split(',').map(x=>x.trim()));
  const open=(calendar.start??0)*3600000,close=(calendar.end??24)*3600000;
  if(!(open>=0&&close>open&&close<=day))return;
  function end(item){
    const span=item.duration??duration(item.eta);
    if(!span)return NaN;
    let t=Date.parse(at)+offset,remaining=span.max*60000;
    if(span.calendar){t+=remaining;remaining=0}
    for(let n=0;n<10000;n++){
      const base=Math.floor(t/day)*day;
      if(!holidays.has(new Date(base).toISOString().slice(0,10))){
        t=Math.max(t,base+open);
        const left=base+close-t;
        if(left>=remaining)return t+remaining-offset;
        remaining-=Math.max(0,left);
      }
      t=base+day;
    }
    return NaN;
  }
  const target=Math.max(...items.map(end));
  if(Number.isFinite(target))return new Date(target).toISOString();
}

export const steps=['Pemilahan','Pencucian','Pengeringan','Penyetrikaan','Pengemasan','Pemeriksaan kualitas','Cuci ulang'];
export function autoComplete(order,now=Date.now()){
  if(order.status!=='Sudah diserahkan'||!(Date.parse(order.disputeUntil)<=now)||order.support?.open||
    (order.balance&&!order.balance.closedAt))return false;
  order.confirmedAt=new Date(now).toISOString();
  order.automaticCompletion=true;
  order.status='Selesai';
  return true;
}
