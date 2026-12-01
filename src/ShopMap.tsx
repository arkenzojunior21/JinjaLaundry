import {useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {MapPin} from 'lucide-react';
import type {Shop} from './api';

export function ShopMap({shops,onOpen}:{shops:Shop[];onOpen:(s:Shop)=>void}){
 const host=useRef<HTMLDivElement>(null);
 const [selected,setSelected]=useState<Shop|null>(null);
 const [tileError,setTileError]=useState(false);
 useEffect(()=>{
  if(!host.current)return;
  setTileError(false);setSelected(null);
  const map=L.map(host.current,{scrollWheelZoom:false}).setView([-7.27,112.74],12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>setTileError(true)).addTo(map);
  const points:L.LatLngTuple[]=[];
  shops.forEach((s,i)=>{
    const point:L.LatLngTuple=[s.lat,s.lng]; points.push(point);
    const icon=L.divIcon({className:'jinja-pin',html:String(i+1),iconSize:[32,32],iconAnchor:[16,32]});
    L.marker(point,{icon,title:s.name,alt:s.name}).on('click',()=>setSelected(s)).addTo(map);
  });
  if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:14});
  return ()=>{map.remove()};
 },[shops]);
 return <section className="mapwrap"><div ref={host} className="mapcanvas" aria-label="Peta toko Surabaya"/>{tileError&&<p role="status">Peta dasar gagal dimuat. Gunakan daftar toko di bawah.</p>}{selected&&<button className="mapcard" onClick={()=>onOpen(selected)}><img src={selected.photo} alt=""/><span><strong>{selected.name}</strong><small><MapPin size={14}/>{selected.area}</small></span>Lihat toko</button>}</section>
}
