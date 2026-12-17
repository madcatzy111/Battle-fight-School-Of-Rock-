#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = 'dist';
const htmlPath = path.join(root, 'index.html');
if (!fs.existsSync(htmlPath)) throw new Error('dist/index.html missing');
const html = fs.readFileSync(htmlPath, 'utf8');
if (/src\/coast\/main\.js/.test(html)) throw new Error('Raw Coastline JS entrypoint still present in built HTML');
const references = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(m => m[1]);
const compiled = references.filter(x => /assets\/.*\.(?:js|css)(?:\?|$)/.test(x));
if (!compiled.some(x => /\.js(?:\?|$)/.test(x))) throw new Error('No bundled JavaScript referenced in built HTML');
for (const ref of compiled) {
  const clean = ref.split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
  if (!fs.existsSync(path.join(root, clean))) throw new Error('Missing built asset: ' + ref);
}
console.log('Coastline dist entrypoint and referenced JS/CSS assets verified');
