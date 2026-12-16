import type {Destination,Payment} from './Banks';
// Tipe bersama membantu editor mengecek nama properti. Pemeriksaan data saat program berjalan tetap ada di server.
export type User = { id:string; name:string; role:'customer'|'partner'|'admin'|'courier'; shopId:string|null; username:string; scopes?:string[] };
export type Service = {id:string;name:string;unit:'kg'|'pcs';price:number;eta:string;available:boolean};
export type DeliveryOption = {area:string;fee:number;start?:number;end?:number;capacity?:number;holidays?:string};
export type Delivery = DeliveryOption & {proposal?:{id:string;at:string;by:'partner'|'customer'};position?:{lat:number;lng:number;at:string};arrivedAt?:string;address:string;pin?:{lat:number;lng:number};pickupAt:string;pickupCourier?:string;pickupCourierPhone?:string;returnAt?:string;returnCourier?:string;returnCourierPhone?:string};
export type Shop = {delivery?:DeliveryOption;automaticQris?:boolean;accounts?:(Pick<Destination,'bank'>&Partial<Destination>)[];id:string;name:string;area:string;address:string;lat:number;lng:number;photo:string;active:boolean;hours:string;services:Service[]};
// Item mencatat pilihan per layanan, sedangkan Order merangkum seluruh transaksi.
export type Item = {serviceId:string;name:string;unit:string;price:number;quantity:number};
export type Balance = {amount:number;progress?:{phase:string;note:string;at:string}[];reference?:string;closedAt?:string};
export type Payout = {destination?:{bank:string;lastFour:string};gross:number;amount:number;reference:string;at:string};
export type Order = {updatedAt?:string;statusNote?:{status:string;text:string};voucher?:string;dueAt?:string;disputeUntil?:string;production?:{step:string;at:string}[];review?:{rating:number;comment:string};paymentMethods?:string[];delivery?:Delivery;balance?:Balance;payout?:Payout;handedAt?:string;readyAt?:string;prepaid?:boolean;customerName:string;payment?:Payment;id:string;shopId:string;shopName:string;status:string;createdAt:string;items:Item[];estimatedTotal:number;total:number;reason:string;weightStatus:string;actualQuantities:Record<string,number>;proposedTotal:number};
// T menjelaskan bentuk respons yang diharapkan pemanggil. await menunggu hasil tanpa membekukan tampilan.
export async function api<T>(path:string, method='GET', body?:unknown):Promise<T>{
 // Ubah objek formulir ke JSON dan sertakan cookie untuk permintaan ke origin yang sama.
 const response=await fetch(path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const data=await response.json();
 // Kode 401 menandai sesi yang tidak berlaku. Kesalahan login ditangani langsung oleh formulir login.
 if(response.status===401 && path!=='/api/login') window.dispatchEvent(new Event('jinja-session-expired'));
 if(!response.ok)throw new Error(data.error||'Permintaan gagal. Coba lagi.');
 // Beri tahu komponen lain ketika pesanan berubah. Hindari penyegaran berulang saat transfer masih ditunggu.
 if(method!=='GET'&&path.startsWith('/api/orders')&&
    ((body as {action?:string})?.action!=='sync-qris'||data?.payment?.status!=='Menunggu transfer')){
   window.dispatchEvent(new Event('jinja-order-updated'));
 }
 return data;
}
// Format rupiah saat menampilkan angka. Perhitungan tetap menggunakan nilai numerik.
export const rupiah=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
export const errorText=(e:unknown)=>e instanceof Error?e.message:'Terjadi kesalahan. Coba lagi.';
