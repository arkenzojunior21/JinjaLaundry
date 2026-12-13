import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
export type Pin={lat:number;lng:number};
// Peta ini memilih titik jemput pelanggan. Lokasi tetap toko diatur terpisah di ShopLocation.tsx.
export function PickupMap({center,pin,onChange,label='Peta titik penjemputan'}:{label?:string;center:Pin;pin:Pin|null;onChange:(p:Pin)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const map=useRef<L.Map|null>(null);
  const change=useRef(onChange);change.current=onChange;
  useEffect(()=>{
    if(!host.current)return;
    // Leaflet memerlukan elemen DOM yang sudah terpasang sebelum membuat peta.
    const view=L.map(host.current,{scrollWheelZoom:false}).setView(center,15);
    map.current=view;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19}).addTo(view);
    view.on('click',e=>change.current({lat:e.latlng.lat,lng:e.latlng.lng}));
    return ()=>{view.remove();map.current=null};
  },[center.lat,center.lng]);
  useEffect(()=>{
    if(!map.current||!pin)return;
    map.current.panTo(pin);
    const marker=L.circleMarker(pin,{radius:8,color:'#fff',fillColor:'#174b88',fillOpacity:1}).addTo(map.current);
    return ()=>{marker.remove()};
  },[pin,center.lat,center.lng]);
  return <><div ref={host} className="pickup-map" aria-label={label}/><button type="button" onClick={()=>{const p=map.current?.getCenter();if(p)onChange({lat:p.lat,lng:p.lng})}}>Gunakan pusat peta</button></>;
}
