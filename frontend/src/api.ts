import type {Destination,Payment} from './Banks';
export type User = { id:string; name:string; role:'customer'|'partner'|'admin'; shopId:string|null; username:string; scopes?:string[] };
export type Service = {id:string;name:string;unit:'kg'|'pcs';price:number;eta:string;available:boolean};
export type DeliveryOption = {area:string;fee:number;start?:number;end?:number;capacity?:number;holidays?:string};
export type Delivery = DeliveryOption & {address:string;pin?:{lat:number;lng:number};pickupAt:string;pickupCourier?:string;returnAt?:string;returnCourier?:string};
export type Shop = {delivery?:DeliveryOption;automaticQris?:boolean;qris?:string|boolean;accounts?:(Pick<Destination,'bank'>&Partial<Destination>)[];id:string;name:string;area:string;address:string;lat:number;lng:number;photo:string;active:boolean;hours:string;services:Service[]};
export type Item = {serviceId:string;name:string;unit:string;price:number;quantity:number};
export type Balance = {amount:number;reference?:string;closedAt?:string};
export type Payout = {gross:number;amount:number;reference:string;at:string};
export type Order = {review?:{rating:number;comment:string};paymentMethods?:string[];delivery?:Delivery;balance?:Balance;payout?:Payout;handedAt?:string;readyAt?:string;prepaid?:boolean;customerName:string;payment?:Payment;id:string;shopId:string;shopName:string;status:string;createdAt:string;items:Item[];estimatedTotal:number;total:number;reason:string;weightStatus:string;actualQuantities:Record<string,number>;proposedTotal:number};
export async function api<T>(path:string, method='GET', body?:unknown):Promise<T>{
 const response=await fetch(path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const data=await response.json();
 if(response.status===401 && path!=='/api/login') window.dispatchEvent(new Event('jinja-session-expired'));
 if(!response.ok)throw new Error(data.error||'Permintaan gagal. Coba lagi.');
 return data;
}
export const rupiah=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
export const errorText=(e:unknown)=>e instanceof Error?e.message:'Terjadi kesalahan. Coba lagi.';
