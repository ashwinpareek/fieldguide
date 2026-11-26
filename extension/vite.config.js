import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// Builds the side panel (ES modules, code-split). content.js is built separately as one IIFE.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: resolve(import.meta.dirname, 'static'),
  build: { outDir: resolve(import.meta.dirname, '../dist-ext'), emptyOutDir: true, rollupOptions: { input: resolve(import.meta.dirname, 'sidepanel.html') } },
});
