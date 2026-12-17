import { build } from 'vite'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
await build({ build: { outDir: 'standalone', rollupOptions: { output: { inlineDynamicImports: true } } } })
const path = 'standalone/assets/',
  files = readdirSync(path)
const data = (name, mime) => 'data:' + mime + ';base64,' + readFileSync(name).toString('base64')
const css = readFileSync(path + files.find((n) => n.endsWith('.css')), 'utf8').replace(
  /url\(([^)]+)\)/g,
  (v, x) => {
    if (x.includes('data:')) return v
    const name = resolve(path, x.replace(/["']/g, ''))
    return 'url(' + data(name, name.endsWith('webp') ? 'image/webp' : 'font/' + name.split('.').at(-1)) + ')'
  },
)
let js = readFileSync(path + files.find((n) => n.endsWith('.js')), 'utf8')
for (const [name, type] of [
  ['world/sor279.bin?v=city120v9', 'application/octet-stream'],
  ['models/CityKit.glb?v=80', 'model/gltf-binary'],
  ['art/atlas.webp', 'image/webp'],
  ['art/riverside.webp', 'image/webp'],
]) {
  js = js.replaceAll('./' + name, data('public/' + name.split('?')[0], type))
}
const html = readFileSync('index.html', 'utf8')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    /<label id="netlabel"[\s\S]*?<\/label\s*>/,
    '<input id="online" hidden type="checkbox"><small>RIVERSIDE • OFFLINE 0.9</small>',
  )
  .replace(
    /<script type="module" src="[^"]+"><\/script>/,
    () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
writeFileSync('BattleFight-0.9.html', html)
