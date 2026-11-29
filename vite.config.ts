import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { woff2Only } from './vite.wallpaper.config';

// Strict Content-Security-Policy for the packaged app only
// (the dev server needs inline scripts for React Fast Refresh).
const csp: Plugin = {
  name: 'cozy-csp',
  apply: 'build',
  transformIndexHtml(html) {
    return html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:" />`,
    );
  },
};

export default defineConfig({
  base: './', // Electron loads dist/index.html via file://
  plugins: [react(), csp],
  css: { postcss: { plugins: [woff2Only] } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: { port: 5173, strictPort: true },
});
