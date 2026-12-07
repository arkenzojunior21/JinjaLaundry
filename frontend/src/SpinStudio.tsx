import {useEffect,useState} from 'react';
import {Pause,Play} from 'lucide-react';
import './spin-studio.css';
import {PartnerPreview} from './PartnerPreview';

export function SpinStudio({shopId}:{shopId?:string}){
  const [playing,setPlaying]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setPlaying(!motion.matches);
    motion.addEventListener('change',update);
    return ()=>motion.removeEventListener('change',update);
  },[]);
  return <section id="putar" className="spin-studio" aria-labelledby="spin-title" data-playing={playing}>
    <div className="spin-left"><div className="press-study" aria-hidden="true"><img src="/images/pressing.webp" alt="" loading="lazy"/></div>
    <div className="spin-caption"><h2 id="spin-title">Di meja perawatan</h2>
      <button type="button" onClick={()=>setPlaying(!playing)}>{playing?<Pause size={18}/>:<Play size={18}/>}
        {playing?'Jeda animasi':'Mulai animasi'}</button>
    </div>
    </div><PartnerPreview key={shopId || "example"} shopId={shopId}/>
  </section>;
}
