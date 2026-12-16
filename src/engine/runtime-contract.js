export const ENGINE_CONTRACT_VERSION = 1

export const ENGINE_TARGETS = Object.freeze({
  web: { renderer: 'webgl2', textureMax: 2048, shadowMap: 1024, quality: 'balanced' },
  android: { renderer: 'vulkan-or-gles3', textureMax: 2048, shadowMap: 1024, quality: 'balanced' },
  ios: { renderer: 'metal', textureMax: 2048, shadowMap: 1024, quality: 'balanced' },
  desktop: { renderer: 'vulkan-or-dx12-or-metal', textureMax: 4096, shadowMap: 2048, quality: 'high' },
  legacy: { renderer: 'webgl1-fallback', textureMax: 1024, shadowMap: 512, quality: 'low' },
})

const REQUIRED_ASSET_FIELDS = ['id', 'kind', 'uri', 'format']

export function validateAssetManifest(manifest) {
  const errors = []
  if (!manifest || manifest.contractVersion !== ENGINE_CONTRACT_VERSION)
    errors.push('Unsupported or missing engine contract version')
  if (!Array.isArray(manifest?.assets)) errors.push('Manifest assets must be an array')
  for (const [index, asset] of (manifest?.assets || []).entries()) {
    for (const field of REQUIRED_ASSET_FIELDS) {
      if (typeof asset?.[field] !== 'string' || !asset[field].trim())
        errors.push(`assets[${index}].${field} is required`)
    }
    if (asset?.format && !['glb', 'gltf', 'ktx2', 'png', 'jpg', 'webp', 'ogg', 'mp3'].includes(asset.format))
      errors.push(`assets[${index}].format is not portable`)
    if (asset?.uri && (asset.uri.startsWith('/') || asset.uri.includes('..')))
      errors.push(`assets[${index}].uri must be a relative asset path`)
  }
  return { valid: errors.length === 0, errors }
}

export function createEngineAdapter({ id, capabilities, loadWorld, createActor, dispose }) {
  if (!id || typeof loadWorld !== 'function' || typeof createActor !== 'function')
    throw new TypeError('Engine adapter requires id, loadWorld and createActor')
  return Object.freeze({
    id,
    capabilities: Object.freeze({ ...capabilities }),
    loadWorld,
    createActor,
    dispose: typeof dispose === 'function' ? dispose : () => {},
  })
}

export function chooseQuality(device = {}) {
  const memory = Number(device.deviceMemory) || 4
  const cores = Number(device.hardwareConcurrency) || 4
  if (memory <= 2 || cores <= 4) return 'low'
  if (memory <= 4 || cores <= 6) return 'balanced'
  return 'high'
}
