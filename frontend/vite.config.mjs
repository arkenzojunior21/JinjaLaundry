import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';

const proxy = {'/api':{target:'http://127.0.0.1:'+ (process.env.API_PORT || '3001'),changeOrigin:false}};
export default defineConfig(({command})=>({
  define:{__RECEIPT_LAN_HOST__:JSON.stringify(command==='serve'?Object.values(networkInterfaces()).flat().find(ip=>ip?.family==='IPv4'&&!ip.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address))?.address||'':'')},
  root:fileURLToPath(new URL('.',import.meta.url)),
  server:{host:'0.0.0.0',proxy},
  preview:{host:'127.0.0.1',proxy}
}));
