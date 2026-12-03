import {useEffect,useState} from 'react';
import {Pause,Play,Shirt,Footprints,Sparkles} from 'lucide-react';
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
    <div className="spin-left"><div className="spin-stage" aria-hidden="true">
      <i className="spin-orbit"/><Sparkles className="spin-star"/>
      <div className="spin-machine">
        <div className="spin-panel"><b>JINJA</b><i/><em/></div>
        <div className="spin-window"><div className="spin-load"><Shirt/><Footprints/></div></div>
      </div>
    </div>
    <div className="spin-caption"><h2 id="spin-title">Putaran cucian</h2>
      <button type="button" onClick={()=>setPlaying(!playing)}>{playing?<Pause size={18}/>:<Play size={18}/>}
        {playing?'Jeda putaran':'Mulai putaran'}</button>
    </div>
    </div><PartnerPreview key={shopId || "example"} shopId={shopId}/>
  </section>;
}
