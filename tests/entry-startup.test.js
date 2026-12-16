import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('entry scene streams the spawn-area city before hiding the loading cover', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const stream = source.indexOf('view.stream(player.root.position.x, player.root.position.z, true)')
  const reveal = source.indexOf("requestAnimationFrame(() => {\n    $('loading').hidden = true")
  assert.notEqual(stream, -1, 'spawn-area world stream must be present')
  assert.ok(reveal > stream, 'loading cover must not hide before the spawn area is prepared')
})

test('Supabase startup has bounded waits and a recoverable account state', async () => {
  const source = await readFile(new URL('../src/game/account.js', import.meta.url), 'utf8')
  assert.match(source, /withTimeout\(supabase\(\), 12000/)
  assert.match(source, /client\.auth\.getSession\(\),\s*10000/)
  assert.match(source, /if \(!activeAccount\) onChange\(null\)/)
  assert.match(source, /if \(!client\) \{/)
  assert.match(source, /clientPromise = null/)
})

test('account controls initialize before the large world pack is awaited', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const init = source.indexOf('async function init()')
  const login = source.indexOf('login($, (nextAccount)', init)
  const world = source.indexOf('const db = await loadPack()', init)
  assert.ok(login > init, 'login handlers must be registered during startup')
  assert.ok(world > login, 'world loading must not block account controls')
  assert.match(source, /applyAccount = selectAccount/)
  assert.match(source, /pendingAccount !== undefined/)
})


test('login screen is revealed before the large world pack finishes loading', async () => {
  const source = await readFile(new URL('../src/game/main.js', import.meta.url), 'utf8')
  const init = source.indexOf('async function init()')
  const login = source.indexOf('login($, (nextAccount)', init)
  const reveal = source.indexOf("$('loading').hidden = true", login)
  const world = source.indexOf('const db = await loadPack()', init)
  assert.ok(reveal > login, 'the splash must be hidden after account handlers are bound')
  assert.ok(world > reveal, 'the login screen must be revealed before world loading')
})


test('loading artwork cannot cover the login screen or intercept its taps', async () => {
  const css = await readFile(new URL('../src/game/game.css', import.meta.url), 'utf8')
  assert.ok(css.includes('#loading {\n  z-index: 1;\n  pointer-events: none;\n}'))
  assert.ok(css.includes('#start {\n  z-index: 2;\n  pointer-events: auto;\n}'))
  assert.ok(css.includes('#hud {\n  z-index: 3;\n}'))
})
