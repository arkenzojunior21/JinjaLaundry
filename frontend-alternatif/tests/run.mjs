import {createServer} from 'vite';
import {testDatabase} from '../../backend/test-database.mjs';
import {createApi} from '../../backend/api.mjs';

const db = await testDatabase();
const api = createApi({pool:db.connect(),demo:true});
const target = await api.listen({port:0,host:'127.0.0.1'});
const web = await createServer({configFile:'frontend-alternatif/vite.config.mjs',server:{port:0,strictPort:false,proxy:{'/api':{target,changeOrigin:false}}}});
try {
  await web.listen();
  process.env.JINJA_TEST_URL = web.resolvedUrls.local[0];
  await import('./browser.mjs');
} finally {
  await web.close();
  await api.close();
  await db.close();
}
