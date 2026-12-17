import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const output = '.vercel/output';
const assets = join(output, 'static');
const production = process.env.VERCEL_ENV === 'production';

function httpsOrigin(value, name) {
  if (!value) throw new Error('Isi ' + name + ' pada pengaturan environment Vercel.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || value !== url.origin) {
    throw new Error(name + ' harus berupa origin HTTPS tanpa path atau garis miring akhir.');
  }
  return url.origin;
}

const backend = httpsOrigin(process.env.JINJA_API_ORIGIN, 'JINJA_API_ORIGIN');
const site = production ? httpsOrigin(process.env.JINJA_SITE_ORIGIN, 'JINJA_SITE_ORIGIN') : null;
// Vercel mengalihkan domain utama ke www dengan HTTP 308.
const origin = site === 'https://jinja-laundry-surabaya.my.id' ? 'https://www.jinja-laundry-surabaya.my.id' : site;
if (backend === site || backend === origin) throw new Error('Alamat backend harus berbeda dari domain frontend.');
const head = [];
if (production) {
  const url = origin + '/';
  head.push('<link rel="canonical" href="' + url + '">');
  head.push('<meta property="og:title" content="JINJA Laundry di Surabaya">');
  head.push('<meta property="og:url" content="' + url + '">');
  const website = {'@context':'https://schema.org','@type':'WebSite',name:'JINJA Laundry',url,inLanguage:'id'};
  head.push('<script type="application/ld+json">' + JSON.stringify(website) + '</script>');
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  if (verification) {
    if (!/^[\w-]+$/.test(verification)) throw new Error('Masukkan nilai content dari tag verifikasi Google.');
    head.push('<meta name="google-site-verification" content="' + verification + '">');
  }
  await writeFile(join(assets,'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+url+'</loc></url></urlset>');
} else {
  head.push('<meta name="robots" content="noindex">');
}

const index = join(assets,'index.html');
const html = await readFile(index,'utf8');
const introduction = '<main><h1>JINJA Laundry di Surabaya</h1><p>Temukan toko laundry di Surabaya, bandingkan harga cuci kiloan dan satuan, lalu pilih antar sendiri atau layanan jemput sesuai area toko.</p></main>';
await writeFile(index,html.replace('</head>',head.join('\n')+'</head>').replace('<div id="root"></div>','<div id="root">'+introduction+'</div>'));
const robots = production ? 'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n' : 'User-agent: *\nAllow: /\n';
await writeFile(join(assets,'robots.txt'),robots);
const routes = [
  ...(!production ? [{src:'/(.*)',headers:{'X-Robots-Tag':'noindex'},continue:true}] : []),
  {src:'/api/(.*)',dest:backend+'/api/$1',headers:{'X-Robots-Tag':'noindex, nofollow','Cache-Control':'private, no-store'}},
  {handle:'filesystem'}
];
await writeFile(join(output,'config.json'),JSON.stringify({version:3,routes},null,2));
