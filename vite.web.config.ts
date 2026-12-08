import { defineConfig } from 'vite'
import { resolve } from 'node:path'
export default defineConfig({
  root: 'web',
  base: './',
  publicDir: false,
  build: {
    outDir: '../dist/web',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve('web/index.html'),
        privacy: resolve('web/privacy-policy.html'),
      },
    },
  },
  esbuild: { jsx: 'automatic' },
})
