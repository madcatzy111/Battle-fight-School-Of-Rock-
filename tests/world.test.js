import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { initial, attend, lesson, gain, validState, canDuel } from '../src/game/rules.js'
const db = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/sor279.bin', import.meta.url))))

test('50 × 50 linked zones, eight island destinations and four campuses', () => {
  assert.equal(db.zones.length, 2500)
  assert.equal(new Set(db.zones.map(([, x, z]) => [x, z].join(','))).size, 2500)
  assert.equal(db.sites.length, 8)
  for (const [i, [x, z]] of db.sites.entries()) {
    const [tile, , , city] = db.zones[Math.floor((z + 6400) / 256) * 50 + Math.floor((x + 6400) / 256)]
    assert.equal(city, i)
    if (i < 4)
      assert.ok(db.tiles[tile].some(([k, , , , , sign]) => k === 'college' && sign === db.schools[i]))
  }
  assert.ok(db.zones.some(([key]) => key === 'bridgeX'))
  assert.ok(db.zones.some(([key]) => key === 'bridgeZ'))
  assert.ok(db.zones.some(([key]) => key === 'water'))
  for (const [key, x, z] of db.zones) {
    assert.ok(db.tiles[key])
    assert.ok(x - 160 >= -6400 && x + 96 <= 6400 && z - 160 >= -6400 && z + 96 <= 6400)
  }
})
test('every instance resolves to finite full-resolution indexed mesh data and PBR material', () => {
  for (const tile of Object.values(db.tiles)) for (const [k] of tile) assert.ok(db.models[k])
  for (const parts of Object.values(db.models)) {
    for (const [mesh, mat, ...transform] of parts) {
      assert.ok(db.meshes[mesh])
      assert.ok(db.paints[mat])
      assert.ok(transform.every(Number.isFinite))
    }
  }
  for (const [pos, normals, ix] of Object.values(db.meshes)) {
    assert.equal(pos.length, normals.length)
    assert.ok(pos.every(Number.isFinite) && normals.every(Number.isFinite))
    assert.equal(ix.length % 3, 0)
    assert.ok(ix.every((n) => n >= 0 && n < pos.length / 3))
  }
  assert.equal(db.signUV.length, (db.meshes.slab[0].length / 3) * 2)
  assert.equal(db.paints.asphalt[1], 0.24)
  assert.equal(db.paints.silver[2], 0.85)
  assert.equal(Object.keys(db.joints).length, 10)
})
test('one credit per hour, 08:00–12:59, varied schedules covering every trade', () => {
  const p = initial({ school: 1 })
  for (let day = 0; day < 12; day++) {
    const offset = day * 1440
    assert.equal(lesson(offset + 479), -1)
    const subjects = new Set()
    for (let hour = 8; hour <= 12; hour++) {
      p.minutes = offset + hour * 60
      subjects.add(lesson(p.minutes))
      const before = p.money
      attend(p)
      attend(p)
      assert.equal(p.money, before + 35)
    }
    assert.equal(subjects.size, 3)
    assert.equal(lesson(offset + 780), -1)
  }
  assert.equal(
    p.skills.reduce((a, b) => a + b, 0),
    60,
  )
})
test('carry surplus XP, filter malformed state and respect teams', () => {
  const p = initial({ name: 'A', school: 0 })
  gain(p, 375, 100)
  assert.deepEqual([p.level, p.xp, p.money], [3, 75, 750])
  const a = { ...p, x: 0, z: 0, angle: 0, speed: 0, attack: 0, mode: 0, team: 0 }
  assert.ok(validState(a))
  assert.ok(!validState({ ...a, x: Infinity }))
  assert.ok(!validState({ ...a, school: 4 }))
  assert.ok(!canDuel(a, a))
  assert.ok(canDuel(a, { ...a, school: 1 }))
  assert.ok(!canDuel({ ...a, mode: 2 }, { ...a, school: 1, mode: 2 }))
  assert.ok(canDuel({ ...a, mode: 2 }, { ...a, team: 1, mode: 2 }))
  assert.ok(!canDuel({ ...a, mode: 3 }, { ...a, mode: 3, school: 1 }))
})
test('authoring script uses only direct 2.79 data APIs', () => {
  const code = readFileSync(new URL('../blender/2_79/build_world_assets.py', import.meta.url), 'utf8')
  assert.doesNotMatch(code, /bpy[.]ops|active_object/)
  for (const name of [
    'bmesh.ops.bevel',
    'bmesh.ops.subdivide_edges',
    'ShaderNode',
    'BsdfPrincipled',
    'bpy.context.scene.objects.link',
    'use_auto_smooth',
    'use_smooth',
  ])
    assert.ok(code.includes(name))
})


test('combat training grows slowly to level 20 and increases max HP', async () => {
  const { awardCombatXp, combatXpNeeded, MAX_COMBAT_LEVEL } = await import('../src/game/rules.js')
  const p = initial({ name: 'Rocker', school: 0 })
  assert.equal(p.combatLevel, 1)
  assert.equal(p.maxHp, 220)
  assert.equal(awardCombatXp(p, combatXpNeeded(1) - 1), 0)
  assert.equal(p.combatLevel, 1)
  assert.equal(awardCombatXp(p, 1), 1)
  assert.equal(p.combatLevel, 2)
  assert.equal(p.maxHp, 232)
  assert.equal(p.hp, 232)
  assert.equal(awardCombatXp(p, 100000), 18)
  assert.equal(p.combatLevel, MAX_COMBAT_LEVEL)
  assert.equal(p.maxHp, 448)
  assert.equal(p.combatXp, 0)
})

test('under-level fighters deal reduced damage and higher-level fighters gain an advantage', async () => {
  const { combatDamage } = await import('../src/game/rules.js')
  assert.equal(combatDamage(1, 10, 12), 2)
  assert.equal(combatDamage(10, 1, 12), 20)
  assert.equal(combatDamage(5, 5, 12), 12)
})
