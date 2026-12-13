import {useEffect,useRef,useState} from 'react';
import {PickupMap,type Pin} from './PickupMap';

// Titik awal peta memakai Surabaya. Koordinat toko yang dipilih pengguna bisa menggantikannya.
const surabaya={lat:-7.2575,lng:112.7521};
type Place={geometry:{coordinates:[number,number]};properties:Partial<Record<'name'|'street'|'housenumber'|'district'|'city'|'locality'|'county'|'countrycode',string>>};
function street(p:Place['properties']){
  return [...new Set([p.name,[p.street,p.housenumber].filter(Boolean).join(' '),p.district,p.city].filter(Boolean))].join(', ');
}
export function ShopLocation(){
  const [query,setQuery]=useState(''),[results,setResults]=useState<Place[]>([]);
  const [pin,setPin]=useState<Pin|null>(null),[address,setAddress]=useState(''),[area,setArea]=useState('');
  const [confirmed,confirm]=useState(false),[loading,setLoading]=useState(false),[message,say]=useState('');
  const active=useRef<AbortController|null>(null);
  // Pencarian alamat berlangsung asinkron. Respons pencarian lama tidak boleh menimpa pilihan terbaru.
  useEffect(()=>()=>active.current?.abort(),[]);
  function cancel(){active.current?.abort();setLoading(false)}
  function select(place:Place){
    const [lng,lat]=place.geometry.coordinates;
    setPin({lat,lng});setAddress(street(place.properties).slice(0,160));
    setArea(place.properties.district||place.properties.locality||'');
    confirm(false);setResults([]);say('Periksa alamat dan kecamatan sebelum konfirmasi.');
  }
  async function lookup(point?:Pin){
    cancel();confirm(false);setResults([]);say('');
    if(point){setPin(point);setAddress('');setArea('')}
    const controller=new AbortController();active.current=controller;setLoading(true);
    const url=new URL(point?'https://photon.komoot.io/reverse':'https://photon.komoot.io/api');
    const coordinates=point||surabaya;
    url.searchParams.set('lat',String(coordinates.lat));url.searchParams.set('lon',String(coordinates.lng));
    if(!point){url.searchParams.set('q',query.trim());url.searchParams.set('limit','5')}
    const timeout=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(url,{signal:controller.signal});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(controller!==active.current||controller.signal.aborted)return;
      const places=(data.features as Place[]).filter(p=>p.properties.countrycode?.toLowerCase()==='id');
      if(point&&places[0]){
        setAddress(street(places[0].properties).slice(0,160));setArea(places[0].properties.district||places[0].properties.locality||'');
      }else if(!point)setResults(places);
      say(places.length?(point?'Periksa alamat pada titik pilihanmu.':'Pilih hasil pencarian.'):'Alamat belum ditemukan. Pilih titik di peta dan isi alamat toko.');
    }catch{if(active.current===controller)say('Pencarian belum tersedia. Pilih titik di peta dan ketik alamat toko.')}
    finally{clearTimeout(timeout);if(active.current===controller)setLoading(false)}
  }
  function edit(){active.current?.abort();active.current=null;setLoading(false);confirm(false);say('')}
  return <div className="shop-location">
    <label>Cari alamat toko<input type="search" value={query} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(query.trim())void lookup()}}} onChange={e=>{edit();setResults([]);setQuery(e.target.value)}} placeholder="Nama jalan atau toko, Surabaya"/></label>
    <button type="button" disabled={!query.trim()||loading} onClick={()=>void lookup()}>Cari di peta</button>
    {!!results.length&&<ul>{results.map((p,i)=><li key={i}><button type="button" onClick={()=>select(p)}>{street(p.properties)}</button></li>)}</ul>}
    <PickupMap center={surabaya} pin={pin} label="Peta lokasi toko" onChange={p=>void lookup(p)}/>
    <p role="status">{loading?'Mencari alamat…':message}</p>
    <label>Alamat toko<input name="address" required maxLength={160} value={address} onChange={e=>{edit();setAddress(e.target.value)}}/></label>
    <label>Kecamatan<input name="area" required maxLength={100} value={area} onChange={e=>{edit();setArea(e.target.value)}}/></label>
    <button type="button" disabled={loading||!pin||!address.trim()||!area.trim()||confirmed} onClick={()=>{confirm(true);say('Lokasi toko dikonfirmasi.')}}>{confirmed?'Lokasi dikonfirmasi':'Konfirmasi lokasi toko'}</button>
    {confirmed&&pin&&<><input type="hidden" name="lat" value={pin.lat}/><input type="hidden" name="lng" value={pin.lng}/></>}
  </div>
}
