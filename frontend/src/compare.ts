import type {Service,Shop} from './api';

export type BasketLine=Pick<Service,'name'|'unit'> & {quantity:number};
export type BookingSelection={method:'pickup'|'dropoff';area:string;amounts:Record<string,number>};
export const serviceKey=({name,unit}:Pick<Service,'name'|'unit'>)=>unit+':'+name.trim().toLowerCase();
export const coverage=(s:Shop)=>(s.delivery?.area||'').split(/[,;]/).map(area=>area.trim()).filter(Boolean);

export function validQuantity({quantity,unit}:BasketLine){
 return quantity>0 && quantity<=1000 && (unit==='pcs'?Number.isInteger(quantity):
   Math.abs(quantity*100-Math.round(quantity*100))<=0.000001);
}

// Setiap toko memiliki ID layanan sendiri. Cocokkan nama dan satuan sebelum menghitung seluruh keranjang.
export function quote(shop:Shop,lines:BasketLine[],pickup:boolean,area:string){
 if(!lines.length || (pickup && (!shop.delivery || (area && !coverage(shop).includes(area)))))return null;
 const amounts:Record<string,number>={};
 let laundry=0;
 const services:Service[]=[];
 for(const line of lines){
   const service=shop.services.find(s=>s.available&&serviceKey(s)===serviceKey(line));
   if(!service || !validQuantity(line))return null;
   amounts[service.id]=line.quantity;
   laundry+=Math.round(service.price*line.quantity);
   services.push(service);
 }
 const fee=pickup?shop.delivery!.fee:0;
 const selection:BookingSelection={method:pickup?'pickup':'dropoff',area:pickup?area:'',amounts};
 return {selection,services,laundry,fee,total:laundry+fee};
}

// Waktu toko mengikuti WIB, termasuk saat perangkat pengunjung berada di zona waktu lain.
export function minutesWIB(now=new Date()){
 const local=new Date(now.getTime()+7*3600000);
 return local.getUTCHours()*60+local.getUTCMinutes();
}

export function isOpen(hours:string,minute:number){
 if(/^24\s*jam(?:\s+WIB)?$/i.test(hours.trim()))return true;
 const match=hours.trim().match(/^(\d{1,2})(?:[.:](\d\d))?\s*[-–—]\s*(\d{1,2})(?:[.:](\d\d))?(?:\s*WIB)?$/i);
 if(!match)return null;
 const [,h1,m1='0',h2,m2='0']=match;
 const start=Number(h1)*60+Number(m1),end=Number(h2)*60+Number(m2);
 if(Number(m1)>59||Number(m2)>59||start>=1440||end>1440||start===end)return null;
 return start<end?minute>=start&&minute<end:minute>=start||minute<end;
}

// Gunakan batas atas rentang. Estimasi bebas seperti "sesuai antrean" tidak diberi durasi rekaan.
export function durationHours({eta}:Pick<Service,'eta'>){
 const match=eta.trim().match(/^(\d+(?:[,.]\d+)?)\s*(?:[-–—]\s*(\d+(?:[,.]\d+)?)\s*)?(jam|hari|menit)$/i);
 if(!match)return Infinity;
 const first=Number(match[1].replace(',','.')),last=Number((match[2]||match[1]).replace(',','.'));
 if(first<=0||last<first)return Infinity;
 return last*({hari:24,jam:1,menit:1/60}[match[3].toLowerCase()]??Infinity);
}

export function turnaround(services:Pick<Service,'eta'>[],basket:boolean){
 if(!services.length)return Infinity;
 const durations=services.map(durationHours);
 return basket?Math.max(...durations):Math.min(...durations);
}
