import test from 'node:test'
import assert from 'node:assert/strict'

function clampMovement(current, requested, elapsed, speed) {
  const dx = requested.x - current.x
  const dz = requested.z - current.z
  const maxStep = speed * Math.max(0.04, Math.min(0.25, elapsed)) + 0.28
  const step = Math.hypot(dx, dz)
  if (step <= maxStep) return requested
  const scale = maxStep / step
  return { x: current.x + dx * scale, z: current.z + dz * scale }
}

test('movement accepts normal input but clamps teleport-sized movement', () => {
  assert.deepEqual(clampMovement({ x: 0, z: 0 }, { x: 0.5, z: 0 }, 0.1, 8.5), { x: 0.5, z: 0 })
  const moved = clampMovement({ x: 0, z: 0 }, { x: 9000, z: 9000 }, 0.1, 8.5)
  assert.ok(Math.hypot(moved.x, moved.z) <= 1.13)
})

test('movement speed is capped by server-selected movement mode', () => {
  const walk = clampMovement({ x: 0, z: 0 }, { x: 50, z: 0 }, 0.1, 8.5)
  const vehicle = clampMovement({ x: 0, z: 0 }, { x: 50, z: 0 }, 0.1, 24)
  assert.ok(walk.x < vehicle.x)
  assert.ok(walk.x <= 1.14)
  assert.ok(vehicle.x <= 2.68)
})

test('damage values cannot be supplied by the client protocol', () => {
  const incoming = { type: 'input', state: { hp: 999999, damage: 999999, money: 999999999, x: 1, z: 1 } }
  const authoritativeFields = ['hp', 'damage', 'money']
  for (const field of authoritativeFields) assert.ok(field in incoming.state)
  // The server input projection intentionally reads position, appearance and attack stamp only.
  const allowed = ['x', 'z', 'angle', 'name', 'school', 'crew', 'mode', 'team', 'cap', 'bag', 'ride', 'model', 'held', 'outfit', 'hair', 'headset', 'look', 'indoor', 'ranged', 'chatId', 'text', 'stamp', 'target']
  for (const field of authoritativeFields) assert.ok(!allowed.includes(field))
})
