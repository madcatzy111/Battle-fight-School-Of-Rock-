import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RESOURCE_INTERACTION_RANGE,
  canInteractWithResource,
  resourceDistance,
} from '../src/game/resources.js'

test('resource distance uses world X/Z coordinates', () => {
  assert.equal(resourceDistance({ x: 10, z: 20 }, { x: 13, z: 24 }), 5)
})

test('resource interaction is limited to the configured range', () => {
  assert.equal(canInteractWithResource({ x: 0, z: 0 }, { x: 3, z: 4 }, 1000), true)
  assert.equal(canInteractWithResource({ x: 0, z: 0 }, { x: 4, z: 4 }, 1000), false)
  assert.equal(RESOURCE_INTERACTION_RANGE, 5.5)
})

test('resource cannot be interacted with while cooling down', () => {
  assert.equal(canInteractWithResource(
    { x: 0, z: 0 },
    { x: 1, z: 1, respawn_at: new Date(5000).toISOString() },
    4000,
  ), false)
})

test('inactive and hidden resource nodes are not interactable', () => {
  assert.equal(canInteractWithResource({ x: 0, z: 0 }, { x: 1, z: 1, active: false }), false)
  assert.equal(canInteractWithResource({ x: 0, z: 0 }, { x: 1, z: 1, mesh: { visible: false } }), false)
})
