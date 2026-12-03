const pieces = [
 ['Baju', <><path fill="#ef96a5" d="m35 19-24 17 12 19 10-6-2 31q19 5 39 0l-2-31 10 6 12-19-24-17q-15 10-31 0Z"/><path fill="#fff2c8" d="M35 19q15 25 31 0-15 9-31 0Z"/><path d="m16 38 9 13m51-1 9-13m-49 38q14 3 28 0"/></>],
 ['Celana', <><path fill="#75a6d9" d="m29 15 42 1 6 65-23 3-5-41-5 41-23-3Z"/><path fill="#bacde6" d="m29 15 42 1 1 9-44-1Z"/><path d="M38 26q0 10-10 12m33-12q0 10 11 12M50 25l-1 18m-25 31 19 3m11 0 20-3"/></>],
 ['Sepatu', <><path fill="#ff9c65" d="M13 53q3-15 10-22 8 15 24 8l8-10 9 14 17 8q10 4 9 18-31 11-76 2Z"/><path fill="#fff4ca" d="M12 63q35 9 78-2l1 10q-28 12-77 3Z"/><path d="m47 43 9-7m-2 12 9-7m-2 12 9-7"/><path fill="#86d8c8" d="m23 47 18 9-8 3-12-5Z"/></>],
 ['Tas', <><path d="M37 34q-2-28 13-28t14 28" fill="none"/><path fill="#ba9ce0" d="m24 31 50-1 5 48q-25 8-58 0Z"/><rect x="31" y="48" width="36" height="23" rx="6" fill="#ffcb75"/><path d="M35 55h27m-6 0v6"/></>],
 ['Handuk', <><path fill="#fcba84" d="M19 53h57q16 0 10 17-3 7-16 7H24q-13-3-5-24Z"/><path fill="#9cd5ce" d="M26 37h49q16 2 8 16-4 6-14 5H25q-14-7 1-21Z"/><path fill="#f6d67c" d="M32 22h37q17 0 11 14-2 7-13 7H30q-13-9 2-21Z"/><path d="M31 30h28m-34 17h27m-29 18h33"/></>],
 ['Selimut', <><path fill="#9ccddc" d="m20 22 52-4 9 14-1 47-60 5Z"/><path fill="#cbaff1" d="m20 22 49-4 2 49-51 5Z"/><path fill="#ffda78" d="m31 37 9-9 9 8-8 11Zm16 19 8-11 10 9-9 9Z"/><path d="m25 76 51-5m-6-50 2 12 8-1"/></>],
] as const;

export function GarmentGallery(){
 return <section className="jp garment-gallery"><h2>Jenis cucian</h2><ul>{pieces.map(([name,art])=><li key={name}><svg aria-hidden="true" viewBox="3 0 94 94"><ellipse cx="50" cy="83" rx="32" ry="4" fill="#163e411f"/><g stroke="#193c43" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" fill="none">{art}</g><path d="m81 12 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff7df"/></svg><strong>{name}</strong></li>)}</ul></section>
}
