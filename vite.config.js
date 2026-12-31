import { defineConfig } from 'vite';
import { shrinkBuildPlugin } from './tools/shrinkBuild.js';

export default defineConfig({
  assetsInclude: ['**/*.bin', '**/*.model'],
  base: './', // the finished build works from any folder
  build: { target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  plugins: [shrinkBuildPlugin()],
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
});
