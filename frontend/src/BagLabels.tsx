import {useState,useEffect} from 'react';

export function BagLabels({id,count}:{id:string;count:number}){
 const [index,setIndex]=useState(1);
 const code=id+'-'+index;
 const [image,setImage]=useState('');
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
   let active=true;
   setFailed(false);setImage('');
   import('qrcode').then(qr=>qr.toDataURL(code,{width:256,margin:4}))
     .then(src=>{if(active)setImage(src)}).catch(()=>{if(active)setFailed(true)});
   return ()=>{active=false};
 },[code]);
 return <section aria-label="Identitas kantong">
   <label>Kantong ke<input type="number" min={1} max={count} value={index}
     onChange={e=>setIndex(Math.min(count,Math.max(1,Math.floor(Number(e.target.value)))))}/></label>
   <p style={{overflowWrap:'anywhere'}}>{code}</p>
   {image?<a download={code+'.png'} href={image}><img width="160" height="160" src={image} alt={'Unduh QR kantong '+index+' dari '+count}/></a>
   :<span role="status">{failed?'QR gagal dimuat. Gunakan kode di atas.':'Menyiapkan QR…'}</span>}
 </section>;
}