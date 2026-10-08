import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit()],
  server: {
    port: 5174,
    strictPort: true,
    fs: { allow: ['../../src/client/src/lib'] },
    // API served by `wrangler dev` of the owner-panel Worker
    proxy: { '/api': { target: 'http://localhost:8788', changeOrigin: true } },
  },
});
