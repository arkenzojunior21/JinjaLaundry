import {rupiah} from './api';

// Terjemahkan angka pendapatan menjadi posisi pada grafik SVG.
export function RevenueLine({values,labels}:{values:number[];labels:string[]}) {
  if (!values.length) return <p>Belum ada data penjualan.</p>;
  const maximum = Math.max(1000,...values);
  const step = 10 ** Math.floor(Math.log10(maximum));
  const ceiling = Math.ceil(maximum / step) * step;
  const x = (i:number) => 4 + 612 * i / Math.max(1,values.length-1);
  // Koordinat Y bertambah ke bawah. Balik skalanya agar pendapatan besar berada lebih tinggi.
  const y = (v:number) => 128 - 120 * v / ceiling;
  return <div className="revenue-line">
    <div className="revenue-scale"><span>{rupiah(ceiling)}</span><span>Rp 0</span></div>
    <svg viewBox="0 0 620 136" preserveAspectRatio="none" role="img" aria-label={'Penjualan harian, '+labels[0]+' sampai '+labels[labels.length-1]+'. Total '+rupiah(values.reduce((a,b)=>a+b,0))}>
      {[8,68,128].map(h=><line key={h} x1="0" x2="620" y1={h} y2={h} stroke="#d5dbe3" vectorEffect="non-scaling-stroke"/>)}
      <polyline points={values.map((v,i)=>x(i)+','+y(v)).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      {values.map((v,i)=><circle key={i} cx={x(i)} cy={y(v)} r={i===values.length-1?3:2} fill="currentColor"><title>{labels[i]} · {rupiah(v)}</title></circle>)}
    </svg>
    <div className="revenue-dates"><span>{labels[0]}</span><span>{labels[labels.length-1]}</span></div>
  </div>;
}
