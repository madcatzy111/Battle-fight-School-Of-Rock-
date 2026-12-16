import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ENGINE_CONTRACT_VERSION,
  ENGINE_TARGETS,
  chooseQuality,
  createEngineAdapter,
  validateAssetManifest,
} from '../src/engine/runtime-contract.js'
import { weatherTypes } from '../src/game/weather.js'

test('portable asset manifest accepts relative GLB and texture assets', () => {
  const result = validateAssetManifest({
    contractVersion: ENGINE_CONTRACT_VERSION,
    assets: [
      { id: 'riverside_shop_01', kind: 'building', uri: 'models/shop.glb', format: 'glb' },
      { id: 'road_asphalt', kind: 'texture', uri: 'textures/asphalt.ktx2', format: 'ktx2' },
    ],
  })
  assert.deepEqual(result, { valid: true, errors: [] })
})

test('portable asset manifest rejects traversal and unsupported formats', () => {
  const result = validateAssetManifest({
    contractVersion: ENGINE_CONTRACT_VERSION,
    assets: [{ id: 'bad', kind: 'model', uri: '../private.glb', format: 'fbx' }],
  })
  assert.equal(result.valid, false)
  assert.ok(result.errors.some((error) => error.includes('not portable')))
  assert.ok(result.errors.some((error) => error.includes('relative asset path')))
})

test('engine adapters expose a stable, frozen capability contract', async () => {
  const adapter = createEngineAdapter({
    id: 'three-web',
    capabilities: { streaming: true, mobile: true },
    loadWorld: async () => 'world',
    createActor: () => ({ id: 'actor-1' }),
  })
  assert.equal(await adapter.loadWorld(), 'world')
  assert.deepEqual(adapter.createActor(), { id: 'actor-1' })
  assert.equal(Object.isFrozen(adapter), true)
  assert.equal(Object.isFrozen(adapter.capabilities), true)
  assert.throws(() => createEngineAdapter({ id: 'broken' }), /requires id/)
})

test('quality selector lowers settings for legacy hardware', () => {
  assert.equal(chooseQuality({ deviceMemory: 2, hardwareConcurrency: 4 }), 'low')
  assert.equal(chooseQuality({ deviceMemory: 4, hardwareConcurrency: 6 }), 'balanced')
  assert.equal(chooseQuality({ deviceMemory: 8, hardwareConcurrency: 12 }), 'high')
  assert.equal(ENGINE_TARGETS.legacy.textureMax, 1024)
})

test('weather presets include the requested climate states', () => {
  assert.deepEqual(weatherTypes, ['clear', 'rain', 'storm', 'snow', 'heat', 'cold'])
})
