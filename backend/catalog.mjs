import catalog from '../shared/catalog.json' with {type:'json'};
import {randomUUID} from 'node:crypto';

// Toko demo dapat langsung dipesan. Mitra lain mengaktifkan layanan setelah memeriksa tarif.
export function completeCatalog(services, demo) {
  const result = services.filter(service => !['baju','celana','handuk'].includes(service.name.trim().toLowerCase()));
  const base = services.find(service => service.name.toLowerCase() === 'cuci lipat')?.price ?? 7500;
  const prices = {'Cuci saja':Math.max(1000,base-1500),'Cuci lipat':base,'Cuci setrika':base+2500,
    'Setrika saja':Math.max(1000,base-2000),Jas:30000,Kebaya:35000,'Gaun pesta':45000,
    'Bed cover':25000,Selimut:18000,'Handuk besar':8000,Tas:20000,Sepatu:25000};
  for (const {name,unit} of catalog) {
    if (result.some(service => service.name.trim().toLowerCase() === name.toLowerCase() && service.unit === unit)) continue;
    result.push({id:randomUUID(),name,unit,price:prices[name],eta:unit==='kg'?'2 hari':'3 hari',available:demo});
  }
  return result;
}
