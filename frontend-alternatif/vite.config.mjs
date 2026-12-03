import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';

const proxy = {'/api':{target:'http://127.0.0.1:'+ (process.env.API_PORT || '3001'),changeOrigin:false}};
export default defineConfig({
  root:fileURLToPath(new URL('.',import.meta.url)),
  server:{port:5174,strictPort:true,host:'127.0.0.1',proxy},
  preview:{port:4174,strictPort:true,host:'127.0.0.1',proxy}
});
