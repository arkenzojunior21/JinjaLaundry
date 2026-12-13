import {motionPaused} from './motion';
import {useRef} from 'react';

// Urutan data di sini menentukan posisi pakaian pada gantungan.
const clothes = ['Kemeja denim', 'Blus putih', 'Kaus garis', 'Kemeja merah'];

function moveHanger(button: HTMLButtonElement, distance: number) {
  const offset = Math.max(-button.clientWidth * .55, Math.min(button.clientWidth * .55, distance));
  button.style.setProperty('--slide', offset + 'px');
  button.style.setProperty('--tilt', -offset / 6 + 'deg');
}

// Ikuti posisi awal pointer, pergeseran, lalu akhir sentuhan untuk membedakan ketukan dan gerakan seret.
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
      </button></div>)}
    </div>
    <figcaption>Geser atau ketuk gantungan baju.</figcaption>
  </figure>;
}
