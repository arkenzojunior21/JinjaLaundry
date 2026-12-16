import catalog from '../../shared/catalog.json';
import { Layers, Shirt } from 'lucide-react';
import type {Service} from './api';

type NamedService = Pick<Service,'name'|'unit'>;
export function serviceUnit(service:NamedService) {
  if (service.unit==='kg') return 'kg';
  return catalog.find(item => item.name.toLowerCase() === service.name.trim().toLowerCase())?.label ?? 'buah';
}

// Gunakan foto produk yang sama dengan galeri untuk barang satuan.
const samples:Record<string,string> = {sepatu:'100% 0%',tas:'0% 100%','handuk besar':'50% 100%'};
const illustrations:Record<string,string> = {
  'cuci lipat':'fold','cuci setrika':'iron','setrika saja':'iron',selimut:'quilt',
  jas:'suit',kebaya:'kebaya','gaun pesta':'dress','bed cover':'bed'
};
export function ServiceIcon({service}:{service:NamedService}) {
  const name=service.name.trim().toLowerCase();
  const image=illustrations[name];
  if (name==='cuci saja') return <span className="service-art service-wash" aria-hidden="true"/>;
  const Icon=service.unit==='kg'?Shirt:Layers;
  if (samples[name]) return <span className="service-art service-sample" aria-hidden="true" style={{backgroundPosition:samples[name]}}/>;
  return <span className="service-art" aria-hidden="true">{image?
    <img src={'/images/service-'+image+(['suit','kebaya','dress','bed'].includes(image)?'.svg':'.webp')} alt="" loading="lazy"/>:<Icon/>}</span>;
}
