import {useEffect,useState} from 'react';
import {Pause,Play,Rotate3d} from 'lucide-react';

export function MachineStudy(){
  const [side,setSide]=useState(false);
  const [running,setRunning]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setRunning(!motion.matches);
    motion.addEventListener('change',sync);
    return ()=>motion.removeEventListener('change',sync);
  },[]);
  return <figure className="machine-study" data-side={side} data-running={running}>
    <div className="machine-floor" aria-hidden="true"/>
    <div className="machine-model" role="img" aria-label="Mesin cuci baja dengan handuk terlipat di atasnya">
      <div className="machine-top"/><div className="machine-side"/>
      <div className="machine-front">
        <div className="instrument-panel"><span>JINJA</span><i/><b/></div>
        <div className="steel-rim"><div className="drum-glass"><div className="wet-linen"/></div></div>
        <div className="machine-vent"/>
      </div>
      <div className="fold-stack"><i/><i/><i/></div>
    </div>
    <figcaption><button type="button" onClick={()=>setSide(!side)} aria-pressed={side}><Rotate3d size={16}/> Sudut pandang</button>
    <button type="button" onClick={()=>setRunning(!running)} aria-label={running?'Jeda animasi mesin':'Putar animasi mesin'}>{running?<Pause size={16}/>:<Play size={16}/>}</button></figcaption>
  </figure>;
}
