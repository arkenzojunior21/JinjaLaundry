import {useId} from 'react';
import './handoff-scene.css';

// Objek ilustrasi digambar dengan koordinat SVG. Atur gerakannya di handoff-scene.css.
function Scooter(){
  return <g strokeLinejoin="round" strokeLinecap="round">
    {[5,40].map(x=><g key={x} transform={`translate(${x} 0)`}><circle r="7.3" fill="#18283a"/><circle r="4" fill="#b6c4cf"/><g className="rim-spokes" stroke="#677e92" strokeWidth=".9"><path d="M-3.6 0h7.2M0-3.6v7.2"/></g><circle r="1.3" fill="#47576b"/></g>)}
    <path d="M-2-5q3-12 16-10l9 8h6l5-15 4-1 7 16-5 1-4-7-5 10H13Q9-11-2-5Z" fill="#4374ad" stroke="#192e4b" strokeWidth="1.2"/>
    <path d="M1-14h17" stroke="#1e2d41" strokeWidth="4"/>
    <rect x="-8" y="-29" width="17" height="13" rx="2" fill="#e8debf" stroke="#7d795f"/>
    <g className="courier-parcel"><rect x="-7" y="-34" width="15" height="5" rx="2" fill="#7399bd"/><rect x="-6" y="-38" width="13" height="4" rx="2" fill="#f0e3c8"/></g>
    <path d="M0-29v12" stroke="#aa9878" strokeWidth="2.4"/>
    <path d="m15-20 9 4-3 10 5 1" fill="none" stroke="#27384a" strokeWidth="5"/>
    <path d="m14-33-5 12q1 5 9 4l6-5-3-9Z" fill="#244e7b"/>
    <path d="m19-29 7 7 8-1" fill="none" stroke="#668ab1" strokeWidth="4.5"/>
    <path d="m33-23 4-1" stroke="#c78e68" strokeWidth="3"/>
    <path d="M14-38q-1 8 5 8l3-3 1-6Z" fill="#c69474"/>
    <path d="M11-36q-2-9 6-10 8 0 8 8l-9 1-2 3Z" fill="#152e50"/>
    <path d="m20-39 6 1" stroke="#84accb" strokeWidth="2"/>
    <path d="m36-23-2-5h-4" fill="none" stroke="#28394d" strokeWidth="2"/>
  </g>;
}

function WalkingCustomer(){
  return <g strokeLinecap="round" strokeLinejoin="round">
    <g strokeWidth="4" fill="none">
      <path className="walk-leg walk-leg-back" d="m0-16 3 8 2 8h-3" stroke="#687e91"/>
      <path className="walk-leg" d="m0-16-2 8-1 8h-3" stroke="#233d58"/>
    </g>
    <path d="M-4-31q5-3 8 2l2 15-11 1Z" fill="#477595"/>
    <circle cx="-1" cy="-37" r="5" fill="#c49372"/>
    <path d="M-6-38q0-8 8-5l3 5-3 2-2-3Z" fill="#293648"/>
    <g className="walk-arm">
      <path d="m-2-28-4 7-4 4" stroke="#c49372" strokeWidth="3.2" fill="none"/>
      <path d="M-16-13h12l2 12h-16Z" fill="#d6c19d" stroke="#958367"/>
      <path d="M-14-13q1-9 7 0" stroke="#958367" fill="none"/>
    </g>
  </g>;
}

// Metode penyerahan menentukan tokoh dan tahapan yang muncul pada ilustrasi.
export function HandoffScene({pickup,status}:{pickup:boolean;status?:string}){
  const sky=useId();
  const riding=pickup&&['Dalam penjemputan','Dalam pengantaran'].includes(status||'');
  const delivered=status==='Sudah diserahkan'||status==='Selesai';
  const labels:Record<string,string>={'Menunggu jadwal':'Menunggu konfirmasi jadwal dari toko','Siap diantar':'Menunggu diantar','Terjadwal diantar':'Pengantaran sudah dijadwalkan','Dalam pengantaran':'Sedang diantar','Dalam penjemputan':'Kurir berangkat menjemput'};
  const title=labels[status||''] || status || (pickup?'Dijemput dan diantar kembali':'Antar cucian ke toko');
  return <figure className="handoff-scene" data-preview={!status} data-riding={riding} data-washing={status==='Diproses'}>
    <svg viewBox="0 0 400 108" aria-hidden="true" focusable="false">
      <defs><linearGradient id={sky} x2="1" y2="1"><stop stopColor="#edf4fa"/><stop offset="1" stopColor="#fbf5e9"/></linearGradient></defs>
      <path fill={`url(#${sky})`} d="M0 0h400v108H0z"/>
      <circle cx="319" cy="24" r="10" fill="#f5deac"/>
      <g className="handoff-cloud" fill="#fff" opacity=".8"><path d="M111 23q1-5 7-5 5-9 13-1 7-1 9 6Z"/><path d="M230 30q2-5 6-4 4-7 10-1 6-1 7 5Z"/></g>
      <g fill="#dbe4e9"><path d="M0 76V60h22V44h19v29h37V56h24v21h28V62h22v12h31V47h20v26h23V60h29v16h31V50h24v22h38V61h23v12h29v14H0Z"/></g>
      <path d="M0 82h400v26H0z" fill="#d1dbe2"/><path d="M0 84h400" stroke="#acbbc8"/><path d="M0 99h400" stroke="#f7f9fa" strokeWidth="2" strokeDasharray="17 12"/>
      <g transform="translate(19 21)">
        <path d="M0 13h70v48H0z" fill="#e4dccb"/><path d="M-3 9h76v13H-3z" fill="#19375a"/>
        <text x="35" y="18.6" textAnchor="middle" fill="white" fontSize="7.4" fontWeight="700" letterSpacing="2">JINJA</text>
        <path d="M2 23h66l5 8H-3z" fill="#7795b0"/><path d="M7 34h32v22H7zM45 33h18v28H45z" fill="#425f74"/>
        <g fill="#cbd9df" stroke="#839aac">{[15,30].map(x=><g key={x}><rect x={x-6} y="41" width="12" height="14" rx="1"/><circle cx={x} cy="48" r="4" fill="#607b91"/><path className="handoff-drum" d={`M${x-2.8} 48q1-3 3-.7t2.6-.3q-.1 4-3.5 3.6Z`} fill="#b9d7e9"/></g>)}</g>
      </g>
      <g transform="translate(323 36)"><path fill="#ebe0cb" d="M0 13h49v33H0z"/><path d="m-5 15 26-19 33 18-3 3-30-15L-3 18Z" fill="#6e7f8b"/><path d="M8 25h13v12H8z" fill="#839cac"/><path d="M29 20h12v26H29z" fill="#b5a791"/></g>
      <g transform="translate(215 80)">
        <path d="M0 0v-23m0 13-6-8" stroke="#8b8377" strokeWidth="2" fill="none"/>
        <g className="street-canopy" fill="#91a8a1"><ellipse cx="0" cy="-25" rx="8" ry="12"/><ellipse cx="-6" cy="-20" rx="5" ry="6"/><ellipse cx="5" cy="-22" rx="5" ry="7"/></g>
      </g>
      {pickup&&!status&&<g className="doorstep-customer" transform="translate(345 83) scale(.72)"><WalkingCustomer/></g>}
      {pickup&&!status&&<g className="wash-steam" fill="none" stroke="#92acc4" strokeWidth="1.6" strokeLinecap="round"><path d="M42 28q-5-4 0-8t0-7M50 27q-4-3 0-7t0-6"/></g>}
      {pickup?<g className="handoff-vehicle" transform={delivered?'translate(270 90)':'translate(101 90)'}><g className="scooter-direction"><Scooter/></g></g>:
      !status?<g className="handoff-walker" transform="translate(127 90)"><WalkingCustomer/></g>:<g transform="translate(106 65)"><g className="handoff-tote"><path d="m0 5 18-1 4 20H-3Z" fill="#dccbad" stroke="#92836b"/><path d="M4 7V3q2-10 8-1l2 5" fill="none" stroke="#8e7f69" strokeWidth="2"/></g></g>}
    </svg>
    {status&&<figcaption aria-live="polite"><strong>{title}</strong><span>{pickup?'Antar-jemput':'Antar sendiri'}</span></figcaption>}
  </figure>;
}
