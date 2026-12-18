import { defineConfig } from 'vite';

// Bound to the loopback interface only. Never 0.0.0.0.
const local = { host: '127.0.0.1', port: 5173, strictPort: true, open: false };

export default defineConfig({
  // Relative asset paths: the same build works at a domain root (Cloudflare Workers)
  // and under a sub-path such as https://<user>.github.io/<repo>/ (GitHub Pages).
  base: './',
  server: local,
  preview: { ...local, port: 4173 },
  // harper.js loads its .wasm via `new URL(..., import.meta.url)`; keep it out of
  // dependency pre-bundling so Vite serves the wasm file from node_modules as-is.
  optimizeDeps: { exclude: ['harper.js'] },
  build: { target: 'es2022' },
});
