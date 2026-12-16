import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    fs: { allow: [repositoryRoot] },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    emptyOutDir: true,
  },
});
