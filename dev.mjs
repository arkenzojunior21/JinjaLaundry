import {spawn} from 'node:child_process';
import {createServer} from 'vite';

// Mulai backend sebagai proses terpisah agar pengembangan frontend dan API bisa dijalankan bersama.
const api = spawn(process.execPath,['--watch','--env-file-if-exists=.env','backend/index.ts'],{stdio:'inherit'});
const web = await createServer({configFile:'frontend/vite.config.mjs'});
// Saat pengembangan dihentikan, hentikan juga proses pendamping agar port dapat dipakai kembali.
async function stop() {
  api.kill();
  await web.close();
}
api.once('exit', async code => { await web.close(); process.exitCode = code ?? 0; });
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,stop);
try {
  await web.listen();
  web.printUrls();
} catch (error) {
  await stop();
  throw error;
}
