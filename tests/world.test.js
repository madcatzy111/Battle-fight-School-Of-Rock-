import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { initial, attend, lesson, gain, validState, canDuel } from '../src/game/rules.js'
const db = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/sor279.bin', import.meta.url))))

test('80 × 80 extended world preserves the eight original city destinations', async () => {
  const { readWorldGrid, zoneAt, roadCenterAt, insideWorld } = await import('../src/game/worldGrid.js')
  const world = readWorldGrid(db)
  assert.equal(db.zones.length, 6400)
  assert.equal(new Set(db.zones.map(([, x, z]) => [x, z].join(','))).size, 6400)
  assert.equal(world.columns, 80)
  assert.equal(world.rows, 80)
  assert.equal(world.zoneSize, 256)
  assert.deepEqual([world.originX, world.originZ, world.maxX, world.maxZ], [-6400, -6400, 14080, 14080])
  assert.equal(db.sites.length, 8)
  assert.equal(Object.keys(db.jobSites).length,8)
  for(const site of Object.values(db.jobSites)){
    assert.equal(site.restaurantPoints.length,4)
    assert.equal(site.deliveryPoints.length,4)
    assert.equal(site.jobBoard.length,2)
    for(const point of [...site.restaurantPoints,...site.deliveryPoints,site.jobBoard])
      assert.equal(point.length,2)
  }
  assert.ok(db.zones.some((zone)=>zone.length>=5&&typeof zone[4]==='string'))
  assert.ok(Object.keys(db.tiles).some(name=>name.startsWith('shoreline')))
  assert.equal(db.world.revision, 4)
  assert.equal(db.world.islands.length, 8)
  assert.ok(db.zones.some(([key]) => key === 'themepark3'))
  for (const key of ['spawn_hub','spawn_garage','topup_counter','advertising_board',
    'staff_kiosk','gacha_machine','slot_machine','ferris_wheel','roller_coaster',
    'carousel','park_gate','park_lamp','park_board','road_bridge_small','sedan',
    'sports_car','pickup_truck','weapon_pistol','weapon_revolver','weapon_smg',
    'weapon_rifle','weapon_shotgun','weapon_sniper','weapon_bat','weapon_knife','weapon_grenade',
    'boulevard','roundabout','expressway','expressway_bridge','expressway_ramp',
    'station_concourse','beach_strip','water_scooter','speedboat','fish_tilapia',
    'fish_catfish','fish_snakehead','fish_carp','fish_gourami',
    'item_food','item_medkit','item_bottle','item_chair','item_stone','item_golden_crate'])
    assert.ok(db.models[key], key)
  for (const [i, [x, z]] of db.sites.entries()) {
    const location = zoneAt(world, x, z)
    const [tile, , , city] = db.zones[location.index]
    assert.equal(city, i)
    if (i < 4)
      assert.ok(db.tiles[tile].some(([k, , , , , sign]) => k === 'college' && sign === db.schools[i]))
  }
  assert.equal(roadCenterAt(world, -4750, 'x'), -4768)
  assert.equal(roadCenterAt(world, -3080, 'z'), -3104)
  assert.ok(insideWorld(world, 14048, 14048))
  assert.ok(!insideWorld(world, 14080, 14080, 1))
  assert.ok(db.zones.some(([key]) => key === 'bridgeX'))
  assert.ok(db.zones.some(([key]) => key === 'bridgeZ'))
  assert.ok(db.zones.some(([key]) => key === 'water'))
  assert.ok(db.models.rail_bridge)
  assert.ok(db.models.station_stairs)
  assert.ok(db.models.road_approach)
  assert.ok(db.tiles.bridgeZ.some(([key,x])=>key==='rail_bridge'&&x===-46))
  assert.ok(db.tiles.bridgeX.some(([key,x,z])=>key==='rail_bridge'&&x===0&&z===-46))
  assert.ok(db.tiles.bridgeZ.some(([key])=>key==='expressway_bridge'))
  assert.ok(db.tiles.bridgeX.some(([key])=>key==='expressway_bridge'))
  assert.ok(Object.entries(db.tiles).some(([name,tile]) => name.startsWith('bridgeZ') && tile.some(([key])=>key==='road_approach')))
  assert.ok(Object.entries(db.tiles).some(([name,tile]) => name.startsWith('bridgeX') && tile.some(([key])=>key==='road_approach')))
  assert.ok(Object.keys(db.tiles).some(name=>name.startsWith('river0v')))
  assert.ok(Object.keys(db.tiles).some(name=>name.startsWith('river5v')))
  assert.ok(Object.keys(db.tiles).some(name=>name.startsWith('zone0v')))
  assert.ok(Object.keys(db.tiles).some(name=>name.startsWith('zone2v')))
  assert.ok(Object.values(db.tiles).some(tile => tile.some(([key]) => key === 'station_stairs')))
  assert.ok(db.tiles.main0.some(([key,x])=>key==='platform'&&x===-46))
  assert.ok(db.tiles.main0.some(([key,x])=>key==='station_stairs'&&x===-46))
  assert.ok(db.tiles.main0.some(([key])=>key==='expressway'))
  assert.ok(db.tiles.main0.some(([key])=>key==='roundabout'))
  assert.ok(db.tiles.main0.some(([key])=>key==='expressway_ramp'))
  assert.ok(db.tiles.main0.some(([key,x])=>key==='station_concourse'&&x===-68))
  for(const [name,tile] of Object.entries(db.tiles).filter(([name])=>name.startsWith('shoreline'))){
    assert.ok(tile.some(([key])=>key==='beach_strip'),name)
  }
  for (const [key, x, z] of db.zones) {
    assert.ok(db.tiles[key])
    assert.ok(x - 160 >= world.minX - 32 && x + 96 <= world.maxX - 32 &&
      z - 160 >= world.minZ - 32 && z + 96 <= world.maxZ - 32)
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
  assert.ok(validState({ ...a, x: 9000, z: -9000 }))
  assert.ok(validState({ ...a, ride: 3 }))
  assert.ok(validState({ ...a, ride: 4 }))
  assert.ok(!validState({ ...a, ride: 5 }))
  assert.ok(!canDuel(a, a))
  assert.ok(canDuel(a, { ...a, school: 1 }))
  assert.ok(!canDuel({ ...a, mode: 2 }, { ...a, school: 1, mode: 2 }))
  assert.ok(canDuel({ ...a, mode: 2 }, { ...a, team: 1, mode: 2 }))
  assert.ok(!canDuel({ ...a, mode: 3 }, { ...a, mode: 3, school: 1 }))
})
test('game coordinates and navigation use Blender world metadata rather than stale 20x20 limits', async () => {
  const play = (await import('../src/game/play.js')).play.toString()
  const view = (await import('../src/game/view.js')).createView.toString()
  assert.ok(play.includes('zoneAt'))
  assert.ok(play.includes('roadCenterAt'))
  assert.ok(!play.includes('(p.z + 2560) / 256'))
  assert.ok(!play.includes('abs(x) > 2558'))
  assert.ok(!play.includes('Math.round(p.x / 64) * 64'))
  assert.ok(view.includes('world.columns'))
  assert.ok(view.includes("'road_approach'"))
  assert.ok(view.includes("'track'"))
  assert.ok(play.includes('setWaypoint'))
  assert.ok(!play.includes('travel(...places[nearest])'))
  assert.ok(play.includes('safePedPosition'))
  assert.ok(play.includes('radius=18+ring*10'))
  assert.ok(play.includes('!water(point.x,point.z)'))
  assert.ok(play.includes('const weapon=weaponModels[name]'))
  assert.ok(play.includes('const itemModel=itemModels[name]'))
  assert.ok(play.includes("'ข้าวกะเพรา':'item_food'"))
  assert.ok(play.includes('function shoot'))
  assert.ok(play.includes('function water'))
  const net=readFileSync(new URL('../src/game/net.js',import.meta.url),'utf8')
  assert.ok(net.includes('[1,2,3,4].includes(m.ride)'))
  assert.ok(play.includes('function startJob'))
  assert.ok(play.includes('job.stage===\'delivery\''))
  assert.ok(play.includes('function pauseJob'))
  assert.ok(play.includes('function resumeQuest'))
  assert.ok(play.includes('savedJob'))
  assert.ok(play.includes('wheelieUntil'))
})

test('Blender 2.79 Building Editor exports placements back into the streamed game pack', () => {
  const builder=readFileSync(new URL('../blender/2_79/build_world_assets.py',import.meta.url),'utf8')
  const editor=readFileSync(new URL('../blender/2_79/building_editor.py',import.meta.url),'utf8')
  assert.ok(builder.includes('def apply_editor_overrides()'))
  assert.ok(builder.includes('building_overrides.json'))
  assert.ok(editor.includes('SOR_OT_place_prefab'))
  assert.ok(editor.includes('SOR_OT_duplicate_prefab'))
  assert.ok(editor.includes('SOR_OT_export_placements'))
  assert.doesNotMatch(editor,/^\s*(prefab|filepath)\s*:/m)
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


test('combat aim, focus slow motion, grapple, breakdance and automatic healing are wired', async () => {
  const play=(await import('../src/game/play.js')).play.toString()
  const view=(await import('../src/game/view.js')).pose.toString()
  const controls=readFileSync(new URL('../src/game/controls.js',import.meta.url),'utf8')
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  assert.ok(play.includes('function toggleAim'))
  assert.ok(play.includes('function toggleSlow'))
  assert.ok(play.includes('function grapple'))
  assert.ok(play.includes('function bboySpecial'))
  assert.ok(play.includes('AUTO HEAL'))
  assert.ok(play.includes('simDt=slowMode?dt*.34:dt'))
  assert.ok(play.includes('aimMode ? 0.105 : 0.34'))
  assert.ok(view.includes('flourish = style===6'))
  assert.ok(view.includes('grapple = style===5'))
  for(const key of ['KeyQ','KeyR','KeyG','KeyB'])assert.ok(controls.includes(key))
  for(const id of ['reticle','focusFill','aim','slow','grapple'])assert.ok(html.includes('id="'+id+'"'))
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
