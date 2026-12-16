import {useSyncExternalStore} from 'react';
import {motionPaused,observeMotion,setMotionPaused} from './motion';
import darkStyles from './dark-appearance.css?raw';

type Theme='light'|'dark'|'system';
const storageKey='jinja-theme';
const system=window.matchMedia('(prefers-color-scheme: dark)');
let choice:Theme='light';
let palette:typeof import('darkreader')|undefined;
let problem='';
const listeners=new Set<()=>void>();
function inform(){for(const listener of listeners)listener()}
function subscribe(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener)}}
function readChoice():Theme{
  try{
    const value=localStorage.getItem(storageKey);
    if(value==='dark'||value==='system')return value;
  }catch{/* Pilihan tetap berlaku selama tab terbuka. */}
  return 'light';
}
function wantsDark(){return choice==='dark'||(choice==='system'&&system.matches)}
async function apply(){
  problem='';
  if(wantsDark()){
    try{
      palette??=await import('darkreader');
      if(wantsDark())palette.enable({darkSchemeBackgroundColor:'#171c22',darkSchemeTextColor:'#e7ebef'},
        {invert:['.jinja-logo'],ignoreImageAnalysis:['.garment-sample'],css:darkStyles});
    }catch{problem='Tema gelap gagal dimuat. Coba lagi.'}
  }else palette?.disable();
  inform();
}
export function initAppearance(){
  choice=readChoice();
  void apply();
  system.addEventListener('change',()=>{if(choice==='system')void apply()});
  window.addEventListener('storage',event=>{
    if(event.key===storageKey||event.key===null){choice=readChoice();void apply()}
  });
}
export function Appearance(){
  const theme=useSyncExternalStore(subscribe,()=>choice);
  const error=useSyncExternalStore(subscribe,()=>problem);
  const paused=useSyncExternalStore(observeMotion,motionPaused);
  const reduced=useSyncExternalStore(observeMotion,()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  return <section><h2>Tampilan</h2>
    <label>Tema tampilan<select value={theme} onChange={e=>{
      choice=e.target.value as Theme;
      try{localStorage.setItem(storageKey,choice)}catch{/* Penyimpanan perangkat opsional. */}
      inform();void apply();
    }}><option value="light">Terang</option><option value="dark">Gelap</option><option value="system">Ikuti perangkat</option></select></label>
    {error&&<p role="alert">{error} <button type="button" onClick={()=>void apply()}>Muat ulang tema</button></p>}
    <label className="profile-check"><input type="checkbox" checked={paused} disabled={reduced}
      onChange={e=>setMotionPaused(e.target.checked)}/>Kurangi animasi{reduced?' (aktif di perangkat)':''}</label>
  </section>;
}
