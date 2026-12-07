/** The paths follow the visible laundry in the 750 × 250 photographic composition.
 * Each aperture stays fixed while a second instance of the same photo moves behind it.
 */
export function WasherCycle() {
  return <svg className="washer-cycle" viewBox="0 0 750 250" role="img" aria-label="Tiga mesin cuci dengan cucian yang bergerak dan drum kanan yang berputar">
    <defs>
      <image id="washer-photo" href="/images/wash-cycle.webp" width="750" height="250"/>
      <clipPath id="washer-load"><path d="M103 112 Q107 97 129 92 Q150 78 178 88 Q208 87 231 109 Q238 143 220 166 Q197 195 163 192 Q119 190 103 155 Z"/></clipPath>
      <clipPath id="washer-tumble"><path d="M378 90 Q395 84 410 90 Q443 90 463 108 Q471 143 449 168 Q419 200 371 188 Q379 145 378 90 Z"/></clipPath>
      <clipPath id="washer-spin"><ellipse cx="632" cy="122" rx="68" ry="68"/></clipPath>
    </defs>
    <use href="#washer-photo"/>
    <g clipPath="url(#washer-load)"><use className="washer-settle" href="#washer-photo"/></g>
    <g clipPath="url(#washer-tumble)"><use className="washer-rock" href="#washer-photo"/></g>
    <g clipPath="url(#washer-spin)"><use className="washer-rotate" href="#washer-photo"/></g>
  </svg>;
}
