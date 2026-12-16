import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';

// Vite meneruskan permintaan /api ke Fastify. Samakan API_PORT dengan nilai yang dipakai backend.
const proxy = {'/api':{target:'http://127.0.0.1:'+ (process.env.API_PORT || '3001'),changeOrigin:false}};
// Resolve the current adapter on demand, even after DHCP or Wi-Fi changes.
// Only a browser on the development machine needs this information.
const receiptLan = {
  name:'jinja-receipt-lan',
  configureServer(server){
    server.middlewares.use('/__jinja/receipt-lan',(req,res)=>{
      const local=['::1','127.0.0.1','::ffff:127.0.0.1'];
      if(req.method!=='GET'||!local.includes(req.socket.remoteAddress)){
        res.writeHead(404).end();
        return;
      }
      // Ambil alamat jaringan ketika diminta agar tautan QR mengikuti perubahan jaringan komputer.
      const hosts=Object.values(networkInterfaces()).flat()
        .filter(ip=>ip?.family==='IPv4'&&!ip.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address))
        .map(ip=>ip.address);
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify([...new Set(hosts)]));
    });
  }
};
export default defineConfig({
  plugins:[receiptLan],
  build:{rollupOptions:{output:{manualChunks(id){
    if(id.includes('/node_modules/leaflet/'))return 'leaflet';
    if(/\/node_modules\/(react|react-dom|scheduler)\//.test(id))return 'react';
  }}}},
  root:fileURLToPath(new URL('.',import.meta.url)),
  server:{host:'0.0.0.0',proxy},
  preview:{host:'127.0.0.1',proxy}
});
