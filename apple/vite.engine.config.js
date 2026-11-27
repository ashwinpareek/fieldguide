import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
// Firebase isn't needed inside JavaScriptCore: guides.js only uses it for Remote Config.
const stub = fileURLToPath(new URL('./firebase-stub.js', import.meta.url));
export default defineConfig({
  resolve: { alias: [{ find: /^\.\/firebase\.js$/, replacement: stub }] },
  publicDir: false,
  build: {
    outDir: 'apple/Fieldguide/Resources', emptyOutDir: false, minify: false,
    lib: { entry: 'apple/engine-entry.js', formats: ['iife'], name: 'FGBundle', fileName: () => 'engine.js' },
  },
});
