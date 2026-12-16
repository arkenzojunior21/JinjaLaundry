// Posisi dan ukuran noda mengacu pada foto asli. Ubah sedikit demi sedikit sambil memeriksa tepi kain.
const stains = [
  [125,122,19,10], [150,105,13,8], [164,125,18,12], [202,117,22,9],
  [128,152,15,13], [180,159,22,12], [209,147,10,7], [154,180,13,8],
];

// Tiga tahap hero berbagi ruang gambar. Periksa kondisi kotor, putaran mesin, dan kilau cucian bersih saat mengubah posisi.
export function WasherCycle() {
  return <svg className="washer-cycle" viewBox="0 0 750 250" role="img"
    aria-label="Dari kiri ke kanan, pakaian bernoda, cucian berputar di mesin, lalu pakaian bersih berkilau di dalam mesin.">
    <defs>
      <image id="washer-photo" href="/images/wash-cycle.webp" width="750" height="250"/>
      {/* Kontur foto 1500 × 500 diperkecil ke koordinat animasi. Setiap pintu ikut bergeser bersama mesinnya. */}
      <clipPath id="washer-left">
        <path transform="scale(.5)" d="M94 35 L118 34 Q149 36 171 120
          C208 68 265 39 329 39 C439 39 527 130 527 242
          C527 353 440 446 329 446 C263 446 208 414 173 364
          Q151 436 118 437 L97 437 C54 436 16 350 16 235 C16 122 54 37 94 35Z"/>
      </clipPath>
      <clipPath id="washer-middle">
        <ellipse cx="632.3" cy="122" rx="101.2" ry="103.4"/>
      </clipPath>
      <clipPath id="washer-right">
        <path transform="scale(.5)" d="M672 66 Q679 60 704 62
          C730 47 761 39 794 39 C904 39 992 130 992 241
          C992 354 903 446 794 446 Q749 446 705 425
          L679 425 Q652 425 631 356 C587 287 584 198 632 128 Q650 78 672 66Z"/>
      </clipPath>
      <clipPath id="washer-load"><path d="M103 112 Q107 97 129 92 Q150 78 178 88 Q208 87 231 109 Q238 143 220 166 Q197 195 163 192 Q119 190 103 155 Z"/></clipPath>
      {/* Only replace the laundry behind the open door, leaving the rim in front. */}
      <clipPath id="washer-clean"><path d="M377 90 Q394 83 410 90 Q443 90 465 108 C476 157 429 209 370 189 Q378 146 377 90 Z"/></clipPath>
      <radialGradient id="drum-shade" gradientUnits="userSpaceOnUse" cx="395" cy="121" r="71">
        <stop offset=".6" stopColor="#261810" stopOpacity="0"/>
        <stop offset=".91" stopColor="#241512" stopOpacity=".18"/>
        <stop offset="1" stopColor="#150f10" stopOpacity=".72"/>
      </radialGradient>
      <clipPath id="washer-spin"><ellipse cx="632" cy="122" rx="68" ry="68"/></clipPath>
      <filter id="washer-mud" colorInterpolationFilters="sRGB" x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency=".11 .18" numOctaves="4" seed="24" result="grain"/>
        <feDisplacementMap in="SourceGraphic" in2="grain" scale="34" xChannelSelector="R" yChannelSelector="G" result="patches"/>
        <feColorMatrix in="grain" values="0 0 0 0 .19  0 0 0 0 .12  0 0 0 0 .06  0 0 3 0 -.86"/>
        <feComposite in2="patches" operator="in"/>
      </filter>
      <radialGradient id="stain-edge">
        <stop stopColor="#372414"/><stop offset=".64" stopColor="#472a14" stopOpacity=".91"/>
        <stop offset="1" stopColor="#51331c" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id="warm-reflection">
        <stop stopColor="#ff9943" stopOpacity=".68"/>
        <stop offset="1" stopColor="#ff9943" stopOpacity="0"/>
      </radialGradient>
      <radialGradient id="shine-halo">
        <stop stopColor="white"/><stop offset="1" stopColor="#bdf4ff" stopOpacity="0"/>
      </radialGradient>
      <g id="shine">
        <circle r="14" fill="url(#shine-halo)"/>
        <path fill="white" d="M0 -12 Q1 -1 9 0 Q1 1 0 12 Q-1 1 -9 0 Q-1 -1 0 -12"/>
      </g>
    </defs>
    <use href="#washer-photo" clipPath="url(#washer-left)"/>
    <g clipPath="url(#washer-load)">
      <g className="washer-settle">
        <use href="#washer-photo" style={{filter:'saturate(.54) brightness(.76)'}}/>
        <g filter="url(#washer-mud)" style={{mixBlendMode:'multiply'}}>
          {stains.map(([x,y,rx,ry])=><ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} fill="url(#stain-edge)"/>)}
        </g>
      </g>
    </g>
    <g transform="translate(-244 0)">
      <use href="#washer-photo" clipPath="url(#washer-middle)"/>
      <g clipPath="url(#washer-spin)"><use className="washer-rotate" href="#washer-photo"/></g>
    </g>
    <g transform="translate(227 0)">
      <use href="#washer-photo" clipPath="url(#washer-right)"/>
      <ellipse cx="345" cy="134" rx="16" ry="45" fill="url(#warm-reflection)" style={{mixBlendMode:'color'}}/>
      <g clipPath="url(#washer-clean)">
        <use href="#washer-photo" transform="translate(396 139) rotate(-16) scale(-1.26 1.22) translate(-166 -138)"/>
        <rect x="369" y="80" width="100" height="115" fill="url(#drum-shade)"/>
      </g>
      {[[395,111,1],[443,129,.72],[413,158,.55],[430,95,.46]].map(([x,y,size],i)=>
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <use href="#shine" className="washer-shine" style={{animationDelay:-(i*1.16)+'s'}}/>
        </g>
      )}
    </g>
  </svg>;
}
