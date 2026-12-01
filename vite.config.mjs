import { defineConfig } from 'vite';
import { createApi } from './server/api.mjs';
const attach = server => { server.middlewares.use(createApi()); };
export default defineConfig({ plugins: [{ name: 'jinja-local-api', configureServer: attach, configurePreviewServer: attach }] });
