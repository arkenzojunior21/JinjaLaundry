// Satu preferensi mengatur gerakan pada beberapa komponen agar pengguna tidak perlu mematikan animasi satu per satu.
const preferenceKey='jinja-motion-paused';
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');

// Periksa preferensi perangkat dan pilihan pengguna sebelum memulai animasi.
export function motionPaused(){
  return reduced.matches || document.documentElement.dataset.motion==='paused';
}

export function setMotionPaused(paused:boolean){
  document.documentElement.dataset.motion=paused?'paused':'active';
  try {localStorage.setItem(preferenceKey,paused?'1':'0')} catch { /* Storage is optional. */ }
  document.dispatchEvent(new Event('jinja-motion-change'));
}

try {
  if(localStorage.getItem(preferenceKey)==='1')document.documentElement.dataset.motion='paused';
} catch { /* Follow the system preference when storage is unavailable. */ }

export function observeMotion(listener:()=>void){
  reduced.addEventListener('change',listener);
  document.addEventListener('jinja-motion-change',listener);
  return ()=>{
    reduced.removeEventListener('change',listener);
    document.removeEventListener('jinja-motion-change',listener);
  };
}
