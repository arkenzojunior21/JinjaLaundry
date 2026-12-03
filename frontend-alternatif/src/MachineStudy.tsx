import {useEffect,useRef,useState} from 'react';
import {MoveHorizontal,Pause,Play} from 'lucide-react';

export function MachineStudy(){
  const model=useRef<HTMLDivElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const angle=useRef(-25);
  const drag=useRef<{id:number;x:number;angle:number}|null>(null);
  const [running,setRunning]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const paint=()=>model.current?.style.setProperty('--turn',angle.current+'deg');
  useEffect(()=>{
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setRunning(!motion.matches);
    motion.addEventListener('change',sync);
    return ()=>motion.removeEventListener('change',sync);
  },[]);
  useEffect(()=>{
    if(!running||!stage.current)return;
    let frame=0,previous=0;
    function tick(time:number){
      if(previous && !drag.current)angle.current+=Math.min(50,time-previous)*.012;
      previous=time;paint();frame=requestAnimationFrame(tick);
    }
    const observer=new IntersectionObserver(([entry])=>{
      cancelAnimationFrame(frame);previous=0;
      if(entry.isIntersecting)frame=requestAnimationFrame(tick);
    });
    observer.observe(stage.current);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[running]);
  return <figure className="machine-study" data-running={running}>
    <div className="machine-floor" aria-hidden="true"/>
    <div className="machine-orbit" ref={stage} tabIndex={0} role="group" aria-label="Model mesin cuci 3D. Geser atau gunakan tombol panah untuk memutar."
      onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle.current+=e.key==='ArrowLeft'?-15:15;paint()}}}
      onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,angle:angle.current}}}
      onPointerMove={e=>{const start=drag.current;if(start?.id===e.pointerId){angle.current=start.angle+(e.clientX-start.x)*.7;paint()}}}
      onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}>
    <div ref={model} className="machine-model" role="img" aria-label="Mesin cuci baja dengan pintu kaca">
      <div className="machine-top"/><div className="machine-side"/><div className="machine-side machine-left"/><div className="machine-back"><i/></div>
      <div className="machine-front"><div className="instrument-panel"><span>JINJA</span><i/><b/></div>
        <div className="steel-rim"><div className="drum-glass"><div className="wet-linen"/></div></div><div className="machine-vent"/>
      </div>
    </div></div>
    <figcaption><span><MoveHorizontal size={16}/> Geser untuk memutar</span><button type="button" onClick={()=>setRunning(!running)} aria-label={running?'Jeda animasi mesin':'Putar animasi mesin'}>{running?<Pause size={16}/>:<Play size={16}/>}</button></figcaption>
  </figure>;
}
