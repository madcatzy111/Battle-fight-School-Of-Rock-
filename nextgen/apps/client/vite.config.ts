import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import path from 'node:path';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
const clientRoot = fileURLToPath(new URL('./', import.meta.url));
const threeRoot = path.resolve(clientRoot, 'node_modules/three');

export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: {
    dedupe: ['three'],
    alias: [
      { find: /^three$/, replacement: path.join(threeRoot, 'build/three.module.js') },
      { find: /^three\\//, replacement: threeRoot + '/' },
    ],
  },
  server: {
    fs: { allow: [repositoryRoot] },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    emptyOutDir: true,
  },
});
