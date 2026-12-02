import { defineConfig } from 'vite';
import { createApi } from './server/api.mjs';
const attach = server => {
  const middleware = createApi({dataDir: process.env.JINJA_DATA_DIR || '.local'});
  server.middlewares.use(middleware);
  server.httpServer?.once('close', () => middleware.close());
};
export default defineConfig({ plugins: [{ name: 'jinja-local-api', configureServer: attach, configurePreviewServer: attach }] });
