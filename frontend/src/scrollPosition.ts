type Position = {y:number; bottom:number; anchor?:string; offset?:number};

// Simpan posisi per tab agar membuka situs pada tab lain tidak mengubah posisi baca pengguna.
const storageKey='jinja-scroll';
// Keep the last viewport in this tab only. Never store recovery links.
export function rememberPosition(){
  if(location.hash.startsWith('#pulihkan-akun/'))return;
  const footer=document.querySelector('footer.jinja-footer');
  const anchor=footer && footer.getBoundingClientRect().top<innerHeight
    ? footer
    : Array.from(document.querySelectorAll('main section[id], main div[id]')).find(el=>{
        const box=el.getBoundingClientRect();
        return box.top<=innerHeight/3 && box.bottom>innerHeight/3;
      });
  const position:Position={
    y:scrollY, bottom:document.documentElement.scrollHeight-innerHeight-scrollY,
    anchor:anchor===footer?'footer':anchor?.id, offset:anchor?.getBoundingClientRect().top
  };
  try{sessionStorage.setItem(storageKey,JSON.stringify({hash:location.hash,position}))}catch{ /* Storage disabled. */ }
}

export function initialPosition():Position|undefined{
  const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
  if(navigation?.type!=='reload')return;
  try{
    // Pulihkan hanya jika hash yang disimpan cocok dengan halaman yang dibuka kembali.
    const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    if(saved?.hash===location.hash)return saved.position;
  }catch{ /* Fall back to normal hash navigation. */ }
}

export function restorePosition(position:Position){
  function restore(){
    const anchor=position.anchor==='footer'?document.querySelector('footer.jinja-footer'):
      position.anchor?document.getElementById(position.anchor):null;
    const top=position.bottom<=2 && position.y>0 ? document.documentElement.scrollHeight :
      anchor && position.offset!==undefined ? scrollY+anchor.getBoundingClientRect().top-position.offset : position.y;
    window.scrollTo({top,behavior:'instant'});
  }
  restore();
  // Reviews, fonts and order data can change the height after the first paint.
  const observer=new ResizeObserver(restore);
  observer.observe(document.body);
  // Hentikan pemulihan saat pengguna mulai menggulir sendiri agar halaman tidak menariknya kembali.
  const inputs=['wheel','touchstart','pointerdown','keydown','hashchange'];
  const timer=window.setTimeout(stop,4000);
  function stop(){
    observer.disconnect();
    clearTimeout(timer);
    inputs.forEach(event=>window.removeEventListener(event,stop,true));
  }
  inputs.forEach(event=>window.addEventListener(event,stop,true));
  return stop;
}
