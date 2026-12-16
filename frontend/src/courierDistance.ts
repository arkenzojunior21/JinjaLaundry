export type Point={lat:number;lng:number};

// Jarak garis lurus di permukaan bumi, tanpa mengirim koordinat ke layanan peta.
export function distanceKm(a:Point,b:Point){
  const rad=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(h)));
}

export function etaText(start:Point,end:Point,at:number){
  const km=distanceKm(start,end);
  const minutes=Math.max(1,Math.ceil(km*60/20));
  const time=new Date(at+minutes*60000).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'});
  return km.toFixed(1).replace('.',',')+' km garis lurus · Perkiraan tiba '+time+' WIB (asumsi 20 km/jam, tanpa lalu lintas)';
}
