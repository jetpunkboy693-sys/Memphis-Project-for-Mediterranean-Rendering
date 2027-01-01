import { defineConfig } from 'vite';
import { shrinkBuildPlugin } from './tools/shrinkBuild.js';

export default defineConfig({
  assetsInclude: ['**/*.bin', '**/*.model'],
  base: './', // the finished build works from any folder
  build: { target: 'es2023', assetsInlineLimit: 0, chunkSizeWarningLimit: 600 },
  plugins: [shrinkBuildPlugin()],
  // Without forwardConsole: an error in every frame would bury the server, which looks up the source of each one, and then it hangs.
  server: { port: 5173, strictPort: true, forwardConsole: false },
  worker: { format: 'es' },
});
