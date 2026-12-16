import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('the login dialog and entry screen are visible without waiting for the map', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<section id="loading" hidden>/)
  assert.match(html, /dialog\.showModal\(\)/)
  assert.match(html, /id="worldStatus"/)
  assert.match(html, /id="retryWorld"/)
})

test('login handlers initialize before the deferred world module is imported', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const login = source.indexOf('login($, selectAccount)')
  const firstPaint = source.indexOf('requestAnimationFrame(() => {\n    requestAnimationFrame(() => void bootWorld())')
  const bootWorld = source.indexOf('async function bootWorld()')
  const worldImport = source.indexOf("await import('./view.js')")
  const worldPack = source.indexOf('db = await loadPack()')
  assert.notEqual(login, -1, 'login controls must initialize')
  assert.ok(firstPaint > login, 'entry UI must be scheduled before world boot')
  assert.ok(bootWorld > login, 'world loading must be isolated in a deferred function')
  assert.ok(firstPaint > bootWorld, 'the deferred boot function is invoked only after the entry UI can paint')
  assert.ok(worldImport > bootWorld, 'the Three.js module import must stay inside deferred world boot')
  assert.ok(worldPack > worldImport, 'the world pack is loaded only after the view module')
})

test('account state is applied immediately instead of waiting for the map', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const login = source.indexOf('login($, selectAccount)')
  const selectAccount = source.indexOf('function selectAccount(nextAccount)')
  const bootWorld = source.indexOf('async function bootWorld()')
  assert.ok(login > 0)
  assert.ok(selectAccount > 0 && selectAccount < bootWorld)
  assert.match(source, /if \(player\) dress\(\)/)
  assert.doesNotMatch(source, /pendingAccount|applyAccount/)
})

test('the start button remains usable for login while the world is loading', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  assert.match(source, /if \(!account\) \{\s*button\.disabled = false\s*button\.textContent = 'เข้าสู่ระบบก่อน'/)
  assert.match(source, /if \(!worldReady \|\| !view \|\| !player \|\| !db\)/)
})

test('world load failures preserve login and expose a map retry action', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  assert.match(source, /โหลดแผนที่ไม่สำเร็จ แต่หน้าเข้าสู่ระบบยังใช้งานได้/)
  assert.match(source, /\$\('retryWorld'\)\.hidden = false/)
  assert.match(source, /\$\('retryWorld'\)\.onclick = \(\) =>/)
})

test('the spawn area streams in the background without blocking game entry', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const ready = source.indexOf('worldReady = true')
  const stream = source.indexOf('void view.stream(player.root.position.x, player.root.position.z, true)')
  assert.notEqual(ready, -1)
  assert.notEqual(stream, -1)
  assert.ok(stream > ready, 'entry is enabled before background spawn streaming completes')
  assert.doesNotMatch(source, /await view\.stream\(player\.root\.position\.x, player\.root\.position\.z, true\)/)
  assert.match(source, /requestAnimationFrame\(frame\)/)
})
test('Supabase startup has bounded waits and a recoverable account state', async () => {
  const source = await readFile(new URL('../src/game/account.js', import.meta.url), 'utf8')
  assert.match(source, /withTimeout\(supabase\(\), 12000/)
  assert.match(source, /client\.auth\.getSession\(\),\s*10000/)
  assert.match(source, /if \(!activeAccount\) onChange\(null\)/)
  assert.match(source, /if \(!client\) \{/)
  assert.match(source, /clientPromise = null/)
  assert.match(source, /if \(dialog\.open && !passwordRecovery\) dialog\.close\(\)/)
})

test('loading artwork cannot cover the login screen or intercept its taps', async () => {
  const css = await readFile(new URL('../src/game/game.css', import.meta.url), 'utf8')
  assert.ok(css.includes('#loading {\n  z-index: 1;\n  pointer-events: none;\n}'))
  assert.ok(css.includes('#start {\n  z-index: 2;\n  pointer-events: auto;\n}'))
  assert.ok(css.includes('#hud {\n  z-index: 3;\n}'))
  assert.match(css, /#worldStatus/)
})
