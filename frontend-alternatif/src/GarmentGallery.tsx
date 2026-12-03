import {Shirt,Footprints,Backpack,Layers,RectangleVertical,Blinds} from 'lucide-react';
export function GarmentGallery(){
 const items=[{name:'Baju',Icon:Shirt},{name:'Celana',Icon:RectangleVertical},{name:'Sepatu',Icon:Footprints},{name:'Tas',Icon:Backpack},{name:'Handuk',Icon:Layers},{name:'Selimut',Icon:Blinds}];
 return <section className="jp garment-gallery"><h2>Jenis cucian</h2><ul>{items.map(({name,Icon})=><li key={name}><Icon aria-hidden="true" size={40} strokeWidth={1.25}/><strong>{name}</strong></li>)}</ul></section>
}
