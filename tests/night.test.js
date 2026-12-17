import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { rank, contract, roadY, combatMove } from '../src/game/night.js'
const db = JSON.parse(gunzipSync(readFileSync('public/world/sor279.bin')))
test('Riverside ramps and four turns meet at deck height', () => {
  const [x, z] = db.ringCenter
  for (const [id, a, h, b] of db.ring)
    if (id !== 'underpass') assert.ok(Math.abs(h - roadY(db, a, b)) < 0.001)
  assert.equal(roadY(db, x + 320, z), 16.06)
  assert.equal(roadY(db, x + 320, z + 320), 16.06)
})
test('seeded infill is distinct and all models exist', () => {
  const all = Object.values(db.infill)
  assert.ok(all.length > 2000)
  assert.equal(all.length, new Set(all.map((v) => JSON.stringify(v))).size)
  for (const group of all) for (const [k] of group) assert.ok(db.models[k])
})
test('5 mission variants, directional combat and progression', () => {
  const points = new Set()
  for (let i = 0; i < 5; i++) points.add(JSON.stringify(contract(db, 'bank', i)[4]))
  assert.equal(points.size, 5)
  assert.equal(combatMove(true, 0, -1, true, true), 'air')
  assert.equal(combatMove(true, 1, 0, true, false), 'slide')
  assert.equal(combatMove(false, 0, 1, false, false), 'throw')
  assert.notEqual(rank(0), rank(700))
})
