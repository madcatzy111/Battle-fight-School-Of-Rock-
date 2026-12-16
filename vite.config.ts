import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves this project from /<repository-name>/
  base: './',
  build: {
    rollupOptions: {
      input: {
        game: resolve(process.cwd(), 'index.html'),
        admin: resolve(process.cwd(), 'admin.html'),
        shop: resolve(process.cwd(), 'shop.html'),
      },
    },
  },
})
