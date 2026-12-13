import {Layers, Shirt} from 'lucide-react';
import type {Service} from './api';

// Pilih ilustrasi berdasarkan nama layanan, lalu sediakan ikon cadangan untuk layanan baru.
export function ServiceIcon({service}:{service:Service}) {
  const name=service.name.toLowerCase();
  const image=name.includes('setrika')?'iron':name.includes('lipat')?'fold':/selimut|bedcover/.test(name)?'quilt':null;
  const Icon=service.unit==='kg'?Shirt:Layers;
  return <span className="service-art" aria-hidden="true">{image?
    <img src={'/images/service-'+image+'.webp'} alt="" loading="lazy"/>:<Icon/>}</span>;
}
