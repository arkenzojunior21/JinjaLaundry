import {Heart,X} from 'lucide-react';
import {useState} from 'react';
import {serviceUnit} from './ServiceIcon';
import {serviceKey,validQuantity,type BasketLine} from './compare';
import type {Service} from './api';

const favoriteKey='jinja-favorite-shops';
function readFavorites():string[]{
 try{
   const ids=JSON.parse(localStorage.getItem(favoriteKey)||'[]');
   return Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[];
 }catch{return []}
}
export function useFavorites(){
 const [favorites,setFavorites]=useState(readFavorites);
 const [temporary,setTemporary]=useState(false);
 function toggle(id:string){
   const next=favorites.includes(id)?favorites.filter(value=>value!==id):[...favorites,id];
   setFavorites(next);
   try{localStorage.setItem(favoriteKey,JSON.stringify(next));setTemporary(false)}
   catch{setTemporary(true)}
 }
 return {favorites,toggle,temporary};
}

export function FavoriteButton({name,active,toggle}:{name:string;active:boolean;toggle:()=>void}){
 return <button className="save-shop" aria-pressed={active} aria-label={'Favorit '+name}
   title={active?'Hapus dari favorit':'Simpan di perangkat ini'} onClick={toggle}>
   <Heart size={19} aria-hidden="true" fill={active?'currentColor':'none'}/>
 </button>;
}

export function Comparison({options,lines,change}:{options:Service[];lines:BasketLine[];change:(lines:BasketLine[])=>void}){
 const remaining=options.filter(s=>!lines.some(line=>serviceKey(line)===serviceKey(s)));
 return <div className="compare-basket">
   <label>Bandingkan biaya
    <select value="" disabled={!remaining.length} onChange={event=>{
     const service=remaining.find(s=>serviceKey(s)===event.target.value);
     if(service)change([...lines,{name:service.name,unit:service.unit,quantity:1}]);
    }}>
     <option value="" disabled>{remaining.length?'Tambah layanan…':'Semua layanan terpilih'}</option>
     {remaining.map(s=><option key={serviceKey(s)} value={serviceKey(s)}>{s.name} · {serviceUnit(s)}</option>)}
    </select>
   </label>
   {lines.length>0&&<div className="basket-lines">
     {lines.map(line=><div key={serviceKey(line)}>
       <label>{line.name}
         <input type="number" max="1000" min={line.unit==='kg'?0.01:1} step={line.unit==='kg'?0.01:1}
           aria-label={'Estimasi '+line.name+' dalam '+serviceUnit(line)} aria-invalid={!validQuantity(line)}
           value={line.quantity||''} onChange={event=>change(lines.map(item=>item===line?{...line,quantity:Number(event.target.value)}:item))}/>
         {serviceUnit(line)}
       </label>
       <button onClick={()=>change(lines.filter(item=>item!==line))} aria-label={'Hapus '+line.name}><X size={17}/></button>
     </div>)}
   </div>}
 </div>;
}
