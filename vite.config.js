import { defineConfig } from 'vite';

export default defineConfig({
  assetsInclude: ['**/*.mpt'],
  base: './', // the finished build works from any folder
  build: { target: 'es2023', assetsInlineLimit: 0 },
  worker: { format: 'es' },
});
