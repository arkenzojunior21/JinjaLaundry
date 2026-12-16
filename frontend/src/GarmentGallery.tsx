import {useState} from 'react';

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
  return <section className="care-index" aria-labelledby="care-title">
    <h2 id="care-title">Jenis cucian</h2>
    <ul>{garments.map(({name},index)=><li key={name}>
      <button type="button" className="garment-choice" aria-expanded={active===index}
        aria-controls="garment-tip" onClick={()=>setActive(active===index?null:index)}>
        <span className="garment-sample" aria-hidden="true"
          style={{backgroundPosition:`${(index%3)*50}% ${index<3?0:100}%`}}/>
        <span>{name}</span>
      </button>
    </li>)}</ul>
    <div id="garment-tip" className="garment-tip" aria-live="polite">
      {active===null?'Pilih jenis cucian untuk melihat tips persiapannya.':garments[active].tip}
    </div>

  </section>;
}
