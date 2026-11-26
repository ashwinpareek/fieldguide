import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(import.meta.dirname, '../dist-ext'), emptyOutDir: false,
    lib: { entry: resolve(import.meta.dirname, 'src/content.js'), name: 'fieldguideContent', formats: ['iife'], fileName: () => 'content.js' },
  },
});
