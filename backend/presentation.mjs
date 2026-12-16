import {createServer as httpServer} from 'node:http';
import {createServer as viteServer} from 'vite';
import {createApi} from './api.mjs';
import {testDatabase} from './test-database.mjs';
import {presentationGateway} from '../frontend/tests/sandbox.mjs';

// Alamat loopback terpisah mencegah cookie demo mengganti sesi pengembangan di 127.0.0.1.
const host='127.0.0.2';
const port=Number(process.env.JINJA_PRESENT_PORT??4174);
if(process.env.NODE_ENV==='production')throw new Error('Mode presentasi hanya untuk pengembangan lokal.');
for(const key of ['PUBLIC_ORIGIN','TRUSTED_PROXY_CIDRS','SMTP_URL','VAPID_PRIVATE_KEY','MIDTRANS_SERVER_KEY'])delete process.env[key];

let db,api,vite,web;
const stop=Promise.withResolvers();
for(const signal of ['SIGINT','SIGTERM','SIGBREAK'])process.on(signal,stop.resolve);
try{
  db=await testDatabase();
  api=createApi({pool:db.connect(),demo:true,gateway:presentationGateway,maintenance:true});
  // Simulator lokal hanya menyediakan pembayaran lewat jalur GoPay, termasuk QR simulasi.
  api.addHook('preSerialization',async(_request,_reply,payload)=>{
    if(Array.isArray(payload?.paymentMethods))payload.paymentMethods=['QRIS','GoPay'];
    return payload;
  });
  const target=await api.listen({host,port:0});
  // Mode middleware menyerahkan penutupan server dan database ke blok finally di bawah.
  vite=await viteServer({
    configFile:false,root:'frontend',envFile:false,
    server:{host,middlewareMode:true,hmr:false,proxy:{'/api':{target,changeOrigin:false}}}
  });
  web=httpServer(vite.middlewares);
  await new Promise((resolve,reject)=>web.once('error',reject).listen(port,host,resolve));
  process.env.PUBLIC_ORIGIN='http://'+host+':'+web.address().port;
  console.log('JINJA presentasi lokal · '+process.env.PUBLIC_ORIGIN);
  console.log('Data sementara dan pembayaran simulasi. Tekan Ctrl+C untuk menutup sesi.');
  await stop.promise;
}catch(error){
  process.exitCode=1;
  console.error(error.code==='EADDRINUSE'?'Port presentasi terpakai. Atur JINJA_PRESENT_PORT.':
    'Presentasi gagal dimulai. Periksa DATABASE_URL dan akses PostgreSQL untuk membuat skema.');
}finally{
  try{
    if(web?.listening)await new Promise(resolve=>web.close(resolve));
    await vite?.close();
  }finally{
    try{await api?.close()}
    finally{await db?.close()}
  }
  if(db)console.log('Skema sementara presentasi sudah dihapus.');
}
