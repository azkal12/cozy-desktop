import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/**
 * Lively wallpaper build → dist-wallpaper/
 * Lively's WebView2 opens the wallpaper as a local file (file://). There, ES-module
 * scripts and crossorigin stylesheets/fonts are blocked by Chromium's file-origin rules,
 * so this build emits ONE classic script + ONE stylesheet, with fonts and images inlined.
 */
/** Chromium only needs WOFF2: drop the WOFF fallbacks so they are not inlined twice. */
export const woff2Only = {
  postcssPlugin: 'cozy-woff2-only',
  Declaration: {
    src(decl: { value: string }) {
      decl.value = decl.value.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]?woff['"]?\)/g, '');
    },
  },
};

const classicScript: Plugin = {
  name: 'cozy-classic-script',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '')
      .replace(/ crossorigin/g, '')
      .replace('</body>', '    <script defer src="./assets/wallpaper.js"></script>\n  </body>');
  },
};

export default defineConfig({
  root: resolve(__dirname, 'wallpaper'),
  publicDir: resolve(__dirname, 'wallpaper', 'lively'), // LivelyInfo.json, LivelyProperties.json, preview, README
  base: './',
  plugins: [react(), classicScript],
  css: { postcss: { plugins: [woff2Only] } },
  define: { 'import.meta.url': '""' },
  build: {
    outDir: resolve(__dirname, 'dist-wallpaper'),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000, // fonts & images as data: URLs (no file-origin font blocking)
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: resolve(__dirname, 'wallpaper/index.html'),
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'assets/wallpaper.js',
        assetFileNames: 'assets/wallpaper[extname]',
      },
    },
  },
});
