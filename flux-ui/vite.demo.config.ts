import { fileURLToPath, URL } from 'node:url'

import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// Build for the public demo only. The normal app build uses vite.config.ts and
// never reads this file.
export default defineConfig({
  root: fileURLToPath(new URL('./src/demo', import.meta.url)),
  // Relative paths, so the demo works from any static host or sub-folder.
  base: './',
  plugins: [
    vue({ template: { transformAssetUrls } }),
    quasar({}),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('./preview-dist', import.meta.url)),
    emptyOutDir: true,
  },
})
