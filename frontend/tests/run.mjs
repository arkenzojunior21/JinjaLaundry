import {createServer} from 'vite';
import {testDatabase} from '../../backend/test-database.mjs';
import {createApi} from '../../backend/api.mjs';
import {gateway} from './sandbox.mjs';

for (const [demo,scenario] of [[true,'./browser.mjs'],[false,'./accounts.mjs']]) {
  // Siapkan database sementara sebelum server demo menerima aksi dari browser.
  const db = await testDatabase({demo});
  const api = createApi({pool:db.connect(),demo,gateway});
  let web;
  try {
    const target = await api.listen({port:0,host:'127.0.0.1'});
    web = await createServer({
      configFile:'frontend/vite.config.mjs',
      // Both simulated devices share this separate loopback interface.
      server:{host:'127.0.0.2',port:0,proxy:{'/api':{target,changeOrigin:false}}}
    });
    await web.listen();
    process.env.JINJA_TEST_URL = 'http://127.0.0.2:'+web.httpServer.address().port;
    // Jalankan skenario dengan server yang sama lalu tutup sumber daya walaupun ada pengujian gagal.
    await import(scenario);
  } finally {
    await web?.close();
    await api.close();
    await db.close();
  }
}
