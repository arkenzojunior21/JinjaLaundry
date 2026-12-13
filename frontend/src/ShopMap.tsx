import {useEffect,useRef,useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {MapPin} from 'lucide-react';
import type {Shop} from './api';

// Terima daftar toko dari direktori sehingga mode daftar dan peta mengikuti filter yang sama.
export function ShopMap({shops,coords,onOpen}:{shops:Shop[];coords:L.LatLngTuple|null;onOpen:(s:Shop)=>void}){
 const host=useRef<HTMLDivElement>(null);
 const [selected,setSelected]=useState<Shop|null>(null);
 const [tileError,setTileError]=useState(false);
 // Bangun peta sesudah elemen tersedia dan bersihkan saat pengguna berpindah tampilan.
 useEffect(()=>{
  if(!host.current)return;
  setTileError(false);setSelected(null);
  const map=L.map(host.current,{scrollWheelZoom:true}).setView([-7.27,112.74],12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).on('tileerror',()=>setTileError(true)).addTo(map);
  const points:L.LatLngTuple[]=[];
  shops.forEach(s=>{
    const point:L.LatLngTuple=[s.lat,s.lng]; points.push(point);
    const name=document.createElement('span');
    name.textContent=s.name;
    const icon=L.divIcon({className:'shop-map-marker',html:name,iconSize:[12,12],iconAnchor:[6,6]});
    L.marker(point,{icon,title:s.name,alt:s.name}).on('click',()=>setSelected(s)).addTo(map);
  });
  if(coords){
    points.push(coords);
    L.circleMarker(coords,{radius:7,color:'#fff',weight:3,fillColor:'#1556bf',fillOpacity:1}).addTo(map)
      .bindTooltip('Lokasi Anda',{permanent:true,direction:'bottom',offset:[0,8],className:'map-user-label'});
  }
  if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[64,38],maxZoom:14,animate:false});
  return ()=>{map.remove()};
 },[shops,coords]);
 return <section className="mapwrap"><div ref={host} className="mapcanvas" aria-label="Peta toko Surabaya"/>{tileError&&<p role="status">Peta dasar gagal dimuat. Gunakan daftar toko di bawah.</p>}{selected&&<button className="mapcard" onClick={()=>onOpen(selected)}><img src={selected.photo} alt=""/><span><strong>{selected.name}</strong><small><MapPin size={14}/>{selected.area}</small></span>Lihat toko</button>}</section>
}
