import {createServer} from 'vite';
import {testDatabase} from '../../backend/test-database.mjs';
import {createApi} from '../../backend/api.mjs';
import {gateway} from './sandbox.mjs';

for (const [demo,scenario] of [[true,'./browser.mjs'],[false,'./accounts.mjs']]) {
  const db = await testDatabase({demo});
  const api = createApi({pool:db.connect(),demo,gateway});
  let web;
  try {
    const target = await api.listen({port:0,host:'127.0.0.1'});
    web = await createServer({configFile:'frontend/vite.config.mjs',server:{port:0,proxy:{'/api':{target,changeOrigin:false}}}});
    await web.listen();
    process.env.JINJA_TEST_URL = web.resolvedUrls.local[0];
    await import(scenario);
  } finally {
    await web?.close();
    await api.close();
    await db.close();
  }
}
