import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { initial, attend, lesson, gain, validState, canDuel, awardCombatXp, combatXpNeeded, monsterArchetypes, monsterForWave } from '../src/game/rules.js'
const db = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/sor279.bin', import.meta.url))))

test('20 × 20 districts of 4 × 4 linked zones, eight destinations and four campuses', () => {
  assert.equal(db.zones.length, 6400)
  assert.equal(new Set(db.zones.map(([, x, z]) => [x, z].join(','))).size, 6400)
  assert.equal(db.sites.length, 8)
  for (const [i, [x, z]] of db.sites.entries()) {
    const [tile, , , city] = db.zones[Math.floor((z + 10240) / 256) * 80 + Math.floor((x + 10240) / 256)]
    assert.equal(city, i)
    assert.equal(db.spawns[i].length, 3)
    for (const pt of db.spawns[i]) assert.equal(region(db, ...pt)[3], i)
    assert.ok(db.tiles[tile].some(([k]) => k === 'hub'))
  }
  for (const [key, x, z] of db.zones) {
    assert.ok(db.tiles[key])
    assert.ok(x - 160 >= -10240 && x + 96 <= 10240 && z - 160 >= -10240 && z + 96 <= 10240)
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
import {
  region,
  gateAt,
  ocean,
  migrate,
  contacts,
  equipment,
  slots,
  acquire,
  trainCost,
  practise,
  frenzy,
  hitPower,
  cars,
  refill,
  route,
  prop,
} from '../src/game/islands.js'
import { loot, shop } from '../src/game/rules.js'
test('every college is in starting district, accessible to its own first-year students', () => {
  for (const [school, pair] of db.courses.entries()) {
    const [tile, , , island] = region(db, ...pair)
    assert.equal(island, 0)
    assert.ok(db.tiles[tile].some(([k, , , , , n]) => k === 'college' && n === db.schools[school]))
    const p = migrate(initial({ school }))
    const entries = contacts(p, db, 0)
    assert.deepEqual(
      entries.map((q) => q.id),
      ['AJ', 'MK'],
    )
    assert.equal(contacts(p, db, 1).length, 0)
    for (const q of entries.reverse()) p.records.push(q.code)
    assert.equal(contacts(p, db, 0).length, 2)
    p.level = 2
    assert.equal(contacts(p, db, 0)[2].id, 'BK')
    assert.equal(contacts(p, db, 1).length, 0)
    p.open = 1
    assert.equal(contacts(p, db, 1).length, 2)
  }
})
test('gates span water, all stations on the loop and intercity endpoints align', () => {
  for (const g of db.gates) {
    assert.deepEqual(gateAt(db, g[0], g[1]), g)
    assert.equal(ocean(db, g[0], g[1]), false)
    assert.equal(ocean(db, g[0] + 8, g[1] + 8), true)
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      const leg = route(db, i, j, 2, false, 7)
      assert.deepEqual(leg.points, [db.rail[i][j], db.rail[i][(j + 1) % 4]])
    }
    if (i === 7) continue
    const locked = route(db, i, 0, i + 1, true, i),
      out = route(db, i, 0, i + 1, true, i + 1),
      back = route(db, i + 1, 0, i, true, i + 1)
    assert.ok(locked.locked)
    assert.deepEqual(locked.points.at(-1), db.rail[i][0])
    assert.deepEqual(out.points, back.points.slice().reverse())
    assert.deepEqual(out.points.at(-1), db.rail[i + 1][0])
  }
})
test('four pocket items, separate pickup space, safe migration and bounded training', () => {
  const p = migrate({ ...initial({ school: 1 }), items: shop.slice(0, 7), x: 182, z: 54 })
  assert.equal(p.x, undefined)
  assert.equal(slots(p), 4)
  assert.equal(p.stash.length, 3)
  assert.ok(acquire(p, shop[8]))
  for (const n of loot) assert.equal(acquire(p, n), '')
  assert.equal(slots(p), 4)
  assert.equal(equipment(p).length, 8)
  assert.equal(p.gear, '')
  assert.equal(frenzy(p), 10)
  assert.ok(hitPower(p, 1, false) > hitPower(p, 6, false))
  const base = hitPower(p, 1, false)
  p.furyXP = 140
  assert.equal(frenzy(p), 15)
  p.furyXP = 440
  assert.equal(frenzy(p), 20)
  assert.equal(hitPower(p, 1, false), base)
  for (let j = 0; j < 8000; j++) {
    p.sp = 100
    practise(p, false)
  }
  assert.equal(p.training, 20)
  assert.ok(p.practice === 0)
  assert.ok(hitPower(p, 1, false) > base)
})
test('vehicles fit their game models and pump charges only affordable capacity', () => {
  const p = { money: 100 }
  for (const [key, [, cost, speed, fuel]] of Object.entries(cars)) {
    assert.ok(db.models[key] && speed > 0 && cost >= 0)
    const v = { fuel: 95, fault: false }
    p.money = 100
    refill(v, key, fuel, 100, p)
    assert.deepEqual(v, { fuel: 100, fault: false })
    assert.equal(p.money, 80)
    v.fuel = 0
    refill(v, key, 'wrong', 40, p)
    assert.ok(v.fault)
    assert.equal(p.money, 40)
    refill(v, key, fuel, 80, p)
    refill(v, key, fuel, NaN, p)
    assert.equal(p.money, 40)
  }
})
test('CityKit is a self-contained textured GLB with editable groups', () => {
  const buf = readFileSync(new URL('../public/models/CityKit.glb', import.meta.url))
  assert.equal(buf.toString('ascii', 0, 4), 'glTF')
  assert.equal(buf.readUInt32LE(8), buf.length)
  const glb = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
  assert.equal(glb.scenes[0].nodes.length, 58)
  assert.ok(glb.images[0].bufferView >= 0)
  assert.ok(glb.materials.some((m) => m.pbrMetallicRoughness.baseColorTexture))
  for (const i of glb.scenes[0].nodes) assert.ok(db.models[glb.nodes[i].name])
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

test('all streaming cells belong to one district and resolve via both navigation APIs', async () => {
  const { readWorldGrid, zoneAt, insideWorld, roadCenterAt } = await import('../src/game/worldGrid.js')
  const world = readWorldGrid(db)
  assert.equal(db.districts.length, 400)
  assert.equal(new Set(db.districts.flatMap((d) => d.cells)).size, 6400)
  for (const d of db.districts) assert.equal(d.cells.length, 16)
  assert.deepEqual([world.originX, world.originZ, world.maxX, world.maxZ], [-10240, -10240, 10240, 10240])
  assert.equal(db.world.revision, 5)
  assert.equal(db.world.islands.length, 8)
  for (const [index, cell] of db.zones.entries()) {
    const [, x, z] = cell
    assert.equal(zoneAt(world, x, z).index, index)
    assert.equal(region(db, x, z), cell)
    assert.ok(insideWorld(world, x, z))
  }
  assert.equal(roadCenterAt(world, -4750, 'x'), -4768)
  assert.equal(roadCenterAt(world, -3080, 'z'), -3104)
  assert.ok(!insideWorld(world, 10240, 10240, 1))
  for (const key of ['bridgeX', 'bridgeZ', 'water', 'themepark0', 'themepark3', 'themepark6'])
    assert.ok(
      db.zones.some(([k]) => k === key),
      key,
    )
  for (const key of [
    'spawn_garage',
    'staff_kiosk',
    'ferris_wheel',
    'roller_coaster',
    'carousel',
    'park_gate',
    'bus_stop',
    'toll',
    'station_stairs',
    'road_approach',
  ])
    assert.ok(db.models[key], key)
})

test('expanded bag, unlocked west bridge and college entrance are available', async () => {
  const { capacity } = await import('../src/game/islands.js')
  const p = migrate(initial({ school: 0 }))
  p.items.push('กระเป๋า')
  assert.equal(capacity(p), 8)
  for (const n of shop.slice(0, 8)) assert.equal(acquire(p, n), '')
  assert.ok(acquire(p, shop[8]))
  assert.ok(db.gates.some((g) => g[3] === 1))
  assert.ok(db.tiles.main0.some(([k]) => k === 'portico'))
  for (const k of ['skygarden', 'portico', 'crossing']) assert.ok(db.models[k].length > 10)
})
test('P2P state never confers moderator rights and limits chat messages', async () => {
  const { cleanState } = await import('../src/game/packet.js')
  const m = {
    name: 'Riverside',
    school: 0,
    x: 0,
    z: 0,
    angle: 0,
    attack: 0,
    crew: '',
    hp: 220,
    speed: 0,
    mode: 0,
    text: 'ก'.repeat(220),
    role: 'Owner',
    vip: 'Admin',
  }
  const packet = cleanState(m)
  assert.equal(packet.role, undefined)
  assert.equal(packet.vip, '')
  assert.equal(packet.text.length, 120)
  assert.equal(cleanState({ ...m, z: Infinity }), null)
  assert.equal(cleanState({ ...m, x: 10241 }), null)
})

test('firearm inventory names resolve to firearm meshes instead of fantasy bottle-like tokens', () => {
  const expected = {
    Colt:'weapon_pistol', 'Glock 17':'weapon_pistol', 'ลูกโม่':'weapon_revolver',
    M4A1:'weapon_rifle', M16:'weapon_rifle', Shotgun:'weapon_shotgun',
    'Combat Shotgun':'weapon_shotgun', Uzi:'weapon_smg', 'Mini Uzi':'weapon_smg',
    RPG:'weapon_rpg', Minigun:'weapon_minigun', Sniper:'weapon_sniper'
  }
  for (const [name,model] of Object.entries(expected)) {
    assert.equal(prop(name),model,name)
    assert.ok(db.models[model], `missing mesh for ${name}: ${model}`)
  }
  assert.equal(prop('ขวด'),'bottle')
  assert.equal(prop('ระเบิด'),'weapon_grenade')
})
test('Blender city grid does not substitute the expressway mesh for ordinary streets', () => {
  const code = readFileSync(new URL('../blender/2_79/build_world_assets.py', import.meta.url), 'utf8')
  assert.ok(code.includes("add('road',x-32,z)\n            add('road',x,z-32,pi/2)"))
  assert.doesNotMatch(code,/add\('road' if (?:ix|iz) else 'express'/)
  assert.doesNotMatch(code,/add\('express',x-32,z\)/)
})

test('legacy at-grade express placements render with the normal street mesh', () => {
  const code = readFileSync(new URL('../src/game/view.js', import.meta.url), 'utf8')
  assert.ok(code.includes("const meshKey = key === 'express' ? 'road' : key"))
  assert.ok(code.includes('new T.InstancedMesh(get(meshKey), mat, 112)'))
})
test('police capture persists jail state after relocating and stops same-frame AI', () => {
  const code = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  const travel = code.indexOf("travel(x + 52, z + (locked ? -16 : 2))")
  const jail = code.indexOf('p.jail = Date.now() + 60000', travel)
  const save = code.indexOf('saveGame()', jail)
  assert.ok(travel >= 0 && jail > travel && save > jail)
  const patrol = code.indexOf('patrol(dt)')
  const jailGuard = code.indexOf('if (jailed()) return', patrol)
  const foesLoop = code.indexOf('for (const a of foes)', jailGuard)
  assert.ok(patrol >= 0 && jailGuard > patrol && foesLoop > jailGuard)
})

test('interior rooms have a glass exit barrier and an E-only safe threshold', () => {
  const code = readFileSync(new URL('../src/game/visits.js', import.meta.url), 'utf8')
  assert.ok(code.includes('new MeshPhysicalMaterial'))
  assert.ok(code.includes('safetyDoor'))
  assert.ok(code.includes('const atSafetyGlass = Math.abs(nx) < 1.15 && nz > 3.2'))
  assert.ok(code.includes("oz >= 3.25 && Math.abs(ox) < 1.5"))
})

test('rural world tiles include homes and community shops instead of empty fields only', () => {
  const code = readFileSync(new URL('../blender/2_79/build_world_assets.py', import.meta.url), 'utf8')
  assert.ok(code.includes("rural_market=[('rural_wood_house','บ้านไม้')"))
  assert.ok(code.includes('elif not water and not open_square:'))
  assert.ok(code.includes('Fill the remaining rural lots with two additional small homes or shops.'))
  assert.ok(code.includes('for j in range(2):'))
  assert.ok(code.includes('if not center and not rural and j==2:'))
})
test('contextual E interaction is positioned beside the right-side controls', () => {
  const css = readFileSync(new URL('../src/game/game.css', import.meta.url), 'utf8')
  assert.ok(css.includes('right: var(--pad);\n  left: auto;\n  translate: none;'))
  assert.ok(css.includes('bottom: 205px;\n    right: 12px;'))
})
test('email auth remains optional and only configured owner UUID receives Owner', () => {
  const code = readFileSync(new URL('../src/game/account.js', import.meta.url), 'utf8')
  assert.ok(code.includes('VITE_SUPABASE_URL'))
  assert.ok(code.includes('VITE_SUPABASE_PUBLISHABLE_KEY'))
  assert.ok(code.includes('VITE_SUPABASE_OWNER_USER_ID'))
  assert.ok(code.includes('user.id === ownerUserId ? \'Owner\' : \'Player\''))
  assert.ok(code.includes('signUp({'))
  assert.ok(code.includes('signInWithPassword({ email: user, password: pw })'))
  assert.ok(code.includes('resetPasswordForEmail'))
})

test('railway stairs are shortened and player landing coordinates match the model', () => {
  const view = readFileSync(new URL('../src/game/view.js', import.meta.url), 'utf8')
  const visits = readFileSync(new URL('../src/game/visits.js', import.meta.url), 'utf8')
  assert.ok(view.includes('steps.position.set(a - 4, 0, b + 13.8)'))
  assert.ok(view.includes('steps.scale.set(1, 1, 0.78)'))
  assert.ok(view.includes("z: b + 18.5"))
  assert.ok(visits.includes('const STAIR_LANDING_OFFSET = 18.5'))
  assert.ok(visits.includes('oz = STAIR_LANDING_OFFSET + 0.2'))
  assert.ok(visits.includes('oz > STAIR_LANDING_OFFSET + 1.5'))
})

test('MMO street monsters have distinct identities and story-specific boss leaders', () => {
  assert.equal(monsterArchetypes.length,6)
  assert.ok(['คนบ้า','ไอ้หนุ่มหมัดเมา','ขี้เมาข้างถนน','คนเก็บขวด','แก๊งเด็กทรงเอ'].every(name =>
    monsterArchetypes.some(monster => monster.name === name)
  ))
  assert.notEqual(monsterForWave(5,0,0).bossName,monsterForWave(5,1,0).bossName)
  assert.equal(monsterForWave(5,0,3).id,'gang-boss')
  assert.ok(monsterArchetypes.every(monster => monster.hpScale > 0 && monster.damageScale > 0 && monster.rewardXp > 0))
})
test('combat XP levels up independently and raises maximum health', () => {
  const player = initial({})
  const before = player.maxHp
  const gained = awardCombatXp(player,combatXpNeeded(1))
  assert.equal(gained,1)
  assert.equal(player.combatLevel,2)
  assert.ok(player.maxHp > before)
})
test('world combat spawns archetypes and awards scaled combat XP on defeat', () => {
  const code = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  assert.ok(code.includes('function spawnMonster(archetype, x, z, level, boss = false)'))
  assert.ok(code.includes('enemy.rewardXp = Math.round'))
  assert.ok(code.includes('awardCombatXp(p, a.rewardXp || 20)'))
  assert.ok(code.includes('monsterForWave(j, quest.town, quest.q.index)'))
})

test('weapon attacks build a damage combo with a fifth-hit finisher and knockback', () => {
  const code = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  assert.ok(code.includes('const chainMultiplier = Math.min(1.65, 1 + (combo - 1) * 0.09)'))
  assert.ok(code.includes('const finisher = combo % 5 === 0'))
  assert.ok(code.includes('const knockback = finisher ? 1.15'))
  assert.ok(code.includes('COMBO FINISHER'))
})
test('firearm users hold an aiming stance and receive recoil animation', () => {
  const view = readFileSync(new URL('../src/game/view.js', import.meta.url), 'utf8')
  const play = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  assert.ok(view.includes('weapon = false'))
  assert.ok(view.includes('weapon && !swim'))
  assert.ok(view.includes('fore.rotation.x = weapon && !drive && !swim'))
  assert.ok(play.includes('isRanged(p.gear) && !didKick'))
  assert.ok(play.includes('!!m.ranged'))
})
test('story waves use a timed boss camera intro and freeze combat during the shot', () => {
  const code = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  assert.ok(code.includes("intro = { until: t + (boss ? 3.4 : 1.55), target: introTarget }"))
  assert.ok(code.includes('cam.lookAt(target.x, targetY + 1.25, target.z)'))
  assert.ok(code.includes('if (intro) {'))
  assert.ok(code.includes("message.classList.add('story-intro')"))
})

test('elevated highways have dedicated ramps, approaches and matching drive height', () => {
  assert.ok(db.models.highway_deck)
  assert.ok(db.models.highway_ramp)
  const highwayTiles = Object.values(db.tiles).filter(tile => tile.some(([key]) => key === 'highway_deck'))
  assert.ok(highwayTiles.length >= 6)
  const generator = readFileSync(new URL('../blender/2_79/build_world_assets.py', import.meta.url), 'utf8')
  assert.ok(generator.includes("add('highway_deck',12,124)"))
  assert.ok(generator.includes("add('highway_ramp',120,92)"))
  assert.ok(generator.includes("add('road_approach',120,51)"))
  const play = readFileSync(new URL('../src/game/play.js', import.meta.url), 'utf8')
  assert.ok(play.includes('function roadHeightAt(x, z)'))
  assert.ok(play.includes('return 6.18'))
  assert.ok(play.includes('return 0.18 + clamp(((z - (sz + 24)) / 64) * 6.0, 0, 6.0)'))
  assert.ok(play.includes('roadHeightAt(p.x, p.z)'))
  const view = readFileSync(new URL('../src/game/view.js', import.meta.url), 'utf8')
  assert.ok(view.includes("'highway_deck'"))
  assert.ok(view.includes("'highway_ramp'"))
})
test('generated world includes dedicated firearm models with detailed visual components', () => {
  for (const key of ['weapon_pistol','weapon_revolver','weapon_rifle','weapon_shotgun','weapon_smg','weapon_sniper','weapon_rpg','weapon_minigun']) {
    assert.ok(db.models[key], `missing generated firearm model: ${key}`)
  }
  const generator = readFileSync(new URL('../blender/2_79/build_world_assets.py', import.meta.url), 'utf8')
  for (const detail of ['Slide serrations','Cylinder face','Folding stock','Stock butt plate','Pump grip grooves','Long-range optic','Ammunition feed housing']) {
    assert.ok(generator.includes(detail), `missing firearm detail: ${detail}`)
  }
})

test('each city starter hub has service booths and City Studio can place those assets', () => {
  for (let i = 0; i < 8; i++) {
    const keys = new Set(db.tiles['main' + i].map(([key]) => key))
    for (const key of ['hub','staff_kiosk','spawn_garage','atm','weapon_store','clothing_store','thai_restaurant'])
      assert.ok(keys.has(key), `main${i} missing ${key}`)
  }
  const buf = readFileSync(new URL('../public/models/CityKit.glb', import.meta.url))
  const glb = JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
  const names = glb.nodes.map(node => node.name)
  for (const key of ['highway_deck','highway_ramp','rural_wood_house','riverside_stilt_house','suburban_villa','weapon_store'])
    assert.ok(names.includes(key), `CityKit missing ${key}`)
})
