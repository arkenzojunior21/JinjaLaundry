import {spawn} from 'node:child_process';
import {createServer} from 'vite';

const api = spawn(process.execPath,['--env-file-if-exists=.env','backend/index.ts'],{stdio:'inherit'});
const web = await createServer({configFile:'frontend/vite.config.mjs'});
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
