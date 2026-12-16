import {useState} from 'react';

type Reader = new (options:{formats:string[]})=>{detect:(source:ImageBitmap)=>Promise<{rawValue:string}[]>};

// Foto label dibaca di perangkat. Kode juga dapat diketik atau dimasukkan pemindai USB.
export function BagCheck({id,count}:{id:string;count:number}){
 const [seen,setSeen]=useState<number[]>([]);
 const [value,setValue]=useState(''),[message,setMessage]=useState('');
 const Detector=(window as unknown as {BarcodeDetector?:Reader}).BarcodeDetector;
 function check(text:string){
   const code=text.trim();
   const index=Number(code.slice(id.length+1));
   if(!Number.isInteger(index)||index<1||index>count||code!==id+'-'+index){
     setMessage('Label tidak sesuai dengan pesanan ini. Periksa kembali kantong.');return
   }
   setSeen(items=>items.includes(index)?items:[...items,index]);
   setMessage('Kantong '+index+(seen.includes(index)?' sudah diperiksa.':' cocok.'));
   setValue('');
 }
 return <details className="jl-driver">
   <summary>Periksa QR kantong · {seen.length}/{count}</summary>
   <p>Periksa semua label. Server mencocokkan setiap kode saat serah terima.</p>
   {seen.map(index=><input key={index} type="hidden" name="bagCodes" value={id+'-'+index}/>)}
   <label>Kode pada label<input value={value} onChange={e=>setValue(e.target.value)}
     onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();check(value)}}}/></label>
   <button type="button" onClick={()=>check(value)}>Cocokkan kode</button>
   {Detector&&<label>Foto QR kantong<input type="file" accept="image/*" capture="environment" onChange={async e=>{
     const file=e.target.files?.[0];e.target.value='';
     if(!file)return;
     let image:ImageBitmap|undefined;
     try{
       image=await createImageBitmap(file);
       const [result]=await new Detector({formats:['qr_code']}).detect(image);
       if(!result)throw Error();
       check(result.rawValue);
     }catch{setMessage('QR tidak terbaca. Masukkan kode pada label.')}
     finally{image?.close()}
   }}/></label>}
   <p role="status">{message}</p>
 </details>
}
