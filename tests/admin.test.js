import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('admin portal is included as a separate GitHub Pages entry', () => {
  const vite = read('vite.config.ts')
  const html = read('admin.html')
  assert.match(vite, /admin:\s*resolve\(process\.cwd\(\), 'admin\.html'\)/)
  assert.match(vite, /shop:\s*resolve\(process\.cwd\(\), 'shop\.html'\)/)
  assert.match(html, /\.\/src\/admin\/main\.js/)
  assert.match(read('shop.html'), /\.\/src\/shop\/main\.js/)
  assert.match(html, /\.\/src\/admin\/admin\.css/)
})

test('admin backend verifies Supabase identity and database role before privileged actions', () => {
  const api = read('supabase/functions/game-control/index.ts')
  assert.match(api, /admin\.auth\.getUser\(token\)/)
  assert.match(api, /from\('user_roles'\)/)
  assert.match(api, /if \(!isStaff\)/)
  assert.match(api, /role !== 'Owner'/)
  assert.match(api, /role === 'Admin'/)
  assert.match(api, /Authorization/)
  assert.doesNotMatch(read('src/admin/main.js'), /SUPABASE_SERVICE_ROLE_KEY|sb_secret_/)
})

test('player currency and level cannot be changed through the public character save path', () => {
  const migration = read('supabase/migrations/20261216200624_admin_portal_game_economy_control.sql')
  assert.match(migration, /enable row level security/i)
  assert.match(migration, /protect_character_economy/)
  assert.match(migration, /new\.premium_currency := 0/)
  assert.match(migration, /new\.currency := old\.currency/)
  assert.match(migration, /new\.level := old\.level/)
  assert.match(read('supabase/migrations/20261216201448_protect_character_updated_at.sql'), /new\.updated_at := old\.updated_at/)
})

test('admin inventory grants are restored on login and reconciled after item consumption', () => {
  const api = read('supabase/functions/game-control/index.ts')
  const account = read('src/game/account.js')
  const game = read('src/game/play.js')
  assert.match(api, /source', 'admin_grant'/)
  assert.match(api, /player_inventory'\)\.delete/)
  assert.match(account, /inventoryItems/)
  assert.match(game, /payload\.quantity/)
})

test('game progress saves go through the guarded Edge Function, not direct character updates', () => {
  const account = read('src/game/account.js')
  assert.match(account, /action: 'save_character'/)
  assert.doesNotMatch(account, /client\.from\('characters'\)\.update/)
})

test('admin actions are audited and queued for the game client', () => {
  const api = read('supabase/functions/game-control/index.ts')
  assert.match(api, /admin_commands/)
  assert.match(api, /admin_audit_log/)
  assert.match(api, /inventory_refresh/)
  assert.match(api, /stats_refresh/)
  assert.match(api, /player_presence/)
  assert.match(api, /player_leave/)
  assert.match(api, /save_character/)
  assert.match(api, /create_purchase/)
  assert.match(api, /payment_not_configured/)
})
