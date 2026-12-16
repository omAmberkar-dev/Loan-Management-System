import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // The root .env is shared with the backend. APP_HOST=0.0.0.0 opens the dev server to the local network.
  // loadEnv with an empty prefix returns the file's values and the process environment together.
  const env = loadEnv(mode, fileURLToPath(new URL('..', import.meta.url)), '');
  const host = env.APP_HOST || 'localhost';
  // Dev server proxies /api to the FastAPI backend so the browser never needs CORS.
  const backend = env.VITE_BACKEND_URL || 'http://localhost:5055';

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host,
      port: 5173,
      allowedHosts: host === '0.0.0.0' ? true : undefined,
      proxy: { '/api': { target: backend, changeOrigin: true } },
    },
  };
});
