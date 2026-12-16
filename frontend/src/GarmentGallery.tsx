import {useId,useState} from 'react';

// Kontur mengikuti koordinat lembar foto asli (1080 × 720). Jalur dalam tas dan tali sepatu menyisakan ruang transparan.
const outlines=[
 'M39 145 L87 83 Q97 68 115 60 L150 45 L166 29 Q169 27 177 29 L199 30 L214 28 Q218 28 233 45 L269 60 Q285 67 298 86 L343 145 L296 193 L284 185 Q290 247 291 309 Q277 312 262 322 C238 336 142 336 119 322 Q104 313 91 309 Q92 246 98 185 L85 193Z',
 'M479 16 Q540 18 600 16 Q604 18 604 40 C619 98 617 119 621 181 L629 343 Q598 349 565 347 C559 279 554 193 542 126 Q540 109 537 125 C524 201 518 270 513 347 Q484 349 449 343 L462 111 Q465 72 475 37 Q475 23 479 16Z',
 'M744 224 L747 221 Q748 196 752 180 Q757 142 771 146 C789 149 789 167 819 163 Q836 162 848 151 Q858 119 871 126 L881 126 L891 130 Q896 126 905 130 C946 119 950 159 912 148 L922 157 L984 192 L1026 202 Q1043 206 1045 215 Q1052 219 1051 243 C1039 261 961 270 882 265 Q757 266 746 258Z M906 134 Q924 148 933 144 Q936 134 906 134Z',
 'M52 500 Q55 497 114 500 C131 331 238 332 251 500 Q304 498 312 501 Q309 582 299 648 L287 689 Q286 694 279 694 L86 694 Q75 694 73 685 L63 648 Q53 548 52 500Z M137 503 Q181 505 225 503 C234 341 135 341 137 503Z',
 'M385 603 C354 567 381 482 439 466 Q516 450 603 437 C669 425 711 523 690 582 Q681 605 652 610 L490 663 Q476 666 461 663 L385 643 Q361 631 385 603Z',
 'M743 518 Q727 504 742 482 C749 461 785 456 825 449 Q875 439 928 435 Q951 434 973 447 L1007 465 Q1068 499 1060 534 Q1064 562 1050 565 Q1072 604 1034 612 L844 648 Q825 654 812 646 L736 585 Q728 581 729 563 Q720 533 743 518Z',
];

// Tambah kategori cucian di daftar ini beserta ilustrasi dan tip penanganannya.
export const garments = [
  {name:'Baju', tip:'Kosongkan saku dan beri tahu mitra jika ada noda pada kerah atau lengan.'},
  {name:'Celana', tip:'Periksa saku depan dan belakang, lalu lepaskan ikat pinggang sebelum diserahkan.'},
  {name:'Sepatu', tip:'Sebutkan bahan sepatu saat menghubungi mitra. Kanvas, kulit, dan suede membutuhkan perawatan berbeda.'},
  {name:'Tas', tip:'Periksa semua kompartemen dan lepaskan gantungan yang mudah terlepas.'},
  {name:'Handuk', tip:'Jika handuk masih lembap, angin-anginkan sebelum dimasukkan ke tas cucian.'},
  {name:'Selimut', tip:'Sebutkan ukuran selimut dan jenis isiannya agar mitra bisa memeriksa pilihan layanan.'},
];

// Pilihan aktif menentukan penjelasan yang ditampilkan tanpa pindah halaman.
export function GarmentGallery() {
  const [active,setActive]=useState<number | null>(null);
  const clip=useId();
  return <section className="care-index" aria-labelledby="care-title">
    <h2 id="care-title">Jenis cucian</h2>
    <ul>{garments.map(({name},index)=><li key={name}>
      <button type="button" className="garment-choice" aria-expanded={active===index}
        aria-controls="garment-tip" onClick={()=>setActive(active===index?null:index)}>
        <svg className="garment-sample" aria-hidden="true" viewBox={`${index%3*360} ${index<3?0:360} 360 360`}>
          <defs><clipPath id={clip+index}><path clipRule="evenodd" d={outlines[index]}/></clipPath></defs>
          <image href="/images/garment-types.webp" width="1080" height="720" clipPath={`url(#${clip+index})`}/>
        </svg>
        <span>{name}</span>
      </button>
    </li>)}</ul>
    <div id="garment-tip" className="garment-tip" aria-live="polite">
      {active===null?'Pilih jenis cucian untuk melihat tips persiapannya.':garments[active].tip}
    </div>

  </section>;
}
