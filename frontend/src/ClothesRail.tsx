import {motionPaused} from './motion';
import {useRef} from 'react';

const links = [['Layanan','layanan'], ['Harga','harga'], ['Pesan Laundry','reservasi'], ['Lacak cucian','lacak']];
const clothes = ['Kemeja denim', 'Blus putih', 'Kaus garis', 'Kemeja merah'];

function moveHanger(button: HTMLButtonElement, distance: number) {
  const offset = Math.max(-button.clientWidth * .55, Math.min(button.clientWidth * .55, distance));
  button.style.setProperty('--slide', offset + 'px');
  button.style.setProperty('--tilt', -offset / 6 + 'deg');
}

export function ClothesRail() {
  const drag = useRef<{button: HTMLButtonElement; start: number; pointer: number} | null>(null);
  return <figure className="clothes-rail">
    <div className="rail-frame">
      {clothes.map((name,i)=><div className="rail-item" key={name}><button type="button" aria-label={'Ayunkan '+name.toLowerCase()}
        onPointerDown={event=>{
          if (drag.current || event.button !== 0) return;
          drag.current={button:event.currentTarget,start:event.clientX,pointer:event.pointerId};
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event=>{
          const active=drag.current;
          if(active?.button===event.currentTarget && active.pointer===event.pointerId)
            moveHanger(active.button,event.clientX-active.start);
        }}
        onLostPointerCapture={event=>{
          if(drag.current?.button===event.currentTarget) {moveHanger(event.currentTarget,0);drag.current=null;}
        }}
        onClick={event=>{
          if (!motionPaused())
            event.currentTarget.querySelector('img')?.animate([{rotate:'0deg'},{rotate:'7deg'},{rotate:'-4deg'},{rotate:'0deg'}],{duration:620,easing:'ease-out'});
        }}>
        <span className="hanger-pivot"><img src={'/images/hanger-'+i+'.webp'} alt="" loading="lazy" draggable="false"/></span>
      </button><a href={'#'+links[i][1]}>{links[i][0]}</a></div>)}
    </div>
    <figcaption>Geser atau ketuk gantungan baju.</figcaption>
  </figure>;
}
