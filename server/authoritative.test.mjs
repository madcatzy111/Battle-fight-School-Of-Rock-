import test from 'node:test'
import assert from 'node:assert/strict'
import { clampMovement, calculatePvpDamage, canPvpDuel, isValidPvpHit } from './simulation.mjs'

test('movement accepts normal input but clamps teleport-sized movement', () => {
  assert.deepEqual(clampMovement({ x: 0, z: 0 }, { x: 0.5, z: 0 }, 0.1, 8.5), { x: 0.5, z: 0 })
  const moved = clampMovement({ x: 0, z: 0 }, { x: 9000, z: 9000 }, 0.1, 8.5)
  assert.ok(Math.hypot(moved.x, moved.z) <= 1.14)
})

test('server movement mode controls maximum speed', () => {
  const walk = clampMovement({ x: 0, z: 0 }, { x: 50, z: 0 }, 0.1, 8.5)
  const vehicle = clampMovement({ x: 0, z: 0 }, { x: 50, z: 0 }, 0.1, 24)
  assert.ok(walk.x < vehicle.x)
  assert.ok(walk.x <= 1.14)
  assert.ok(vehicle.x <= 2.69)
})

test('server calculates combo damage and critical hits', () => {
  assert.equal(calculatePvpDamage(5, false).critical, true)
  assert.ok(calculatePvpDamage(8, true).damage > calculatePvpDamage(1, false).damage)
})

test('PvP policy rejects same player, safe mode and same-team targets', () => {
  const a = { userId: 'a', mode: 2, team: 1, school: 0, crew: 'red', indoor: false }
  assert.equal(canPvpDuel(a, { ...a, userId: 'b' }), false)
  assert.equal(canPvpDuel({ ...a, mode: 3 }, { ...a, userId: 'b', mode: 3 }), false)
  assert.equal(canPvpDuel(a, { ...a, userId: 'b', team: 1 }), false)
  assert.equal(canPvpDuel(a, { ...a, userId: 'b', team: 0 }), true)
})

test('server validates range, facing and attack cooldown', () => {
  const attacker = { x: 0, z: 0, angle: 0, ranged: false, lastAttackAt: 0 }
  assert.equal(isValidPvpHit(attacker, { x: 0, z: 2 }, 500), true)
  assert.equal(isValidPvpHit(attacker, { x: 0, z: 2 }, 100), false)
  assert.equal(isValidPvpHit(attacker, { x: 20, z: 0 }, 500), false)
  assert.equal(isValidPvpHit(attacker, { x: 0, z: -2 }, 500), false)
})
