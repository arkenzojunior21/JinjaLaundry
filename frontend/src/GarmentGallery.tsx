const garments = ['Baju', 'Celana', 'Sepatu', 'Tas', 'Handuk', 'Selimut'];

export function GarmentGallery() {
  return <section className="care-index"><h2>Jenis cucian</h2>
    <ul>{garments.map(name=><li key={name}>{name}</li>)}</ul>
    <a href="#harga">Lihat layanan dan tarif →</a>
  </section>;
}
