import { defineConfig } from 'vite';
import { trimShadersPlugin } from './tools/trimShaders.js';

export default defineConfig({
  assetsInclude: ['**/*.bin'],
  base: './', // the finished build works from any folder
  build: { target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  plugins: [trimShadersPlugin()],
  worker: { format: 'es' },
});
