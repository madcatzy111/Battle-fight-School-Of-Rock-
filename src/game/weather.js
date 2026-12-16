import * as T from 'three'

const PRESETS = {
  clear: { count: 0, speed: 0, fog: 0, tint: 0xffffff },
  rain: { count: 420, speed: 18, fog: 0.12, tint: 0x8ca5b8 },
  storm: { count: 760, speed: 25, fog: 0.28, tint: 0x53657c },
  snow: { count: 360, speed: 2.8, fog: 0.2, tint: 0xdce8f2 },
  heat: { count: 0, speed: 0, fog: 0.04, tint: 0xffd5a3 },
  cold: { count: 90, speed: 0.9, fog: 0.12, tint: 0xb9d3e8 },
}

export function createWeather(scene, camera, renderer, compact = false) {
  const capacity = compact ? 420 : 900
  const positions = new Float32Array(capacity * 3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  const material = new T.PointsMaterial({
    color: 0xd9efff,
    size: compact ? 0.075 : 0.095,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    sizeAttenuation: true,
  })
  const particles = new T.Points(geometry, material)
  particles.frustumCulled = false
  particles.renderOrder = 20
  scene.add(particles)

  const baseFogNear = scene.fog?.near ?? 22
  const baseFogFar = scene.fog?.far ?? 70
  const baseBackground = scene.background?.clone?.() ?? new T.Color(0x9cdafa)
  const flash = new T.AmbientLight(0xb8d9ff, 0)
  scene.add(flash)
  let type = 'clear'
  let intensity = 1
  let lastThunder = -1
  let disposed = false

  function set(nextType = 'clear', nextIntensity = 1) {
    const resolvedType = PRESETS[nextType] ? nextType : 'clear'
    const resolvedIntensity = T.MathUtils.clamp(Number(nextIntensity) || 0, 0, 1.5)
    if (resolvedType === type && resolvedIntensity === intensity) return type
    type = resolvedType
    intensity = resolvedIntensity
    const preset = PRESETS[type]
    particles.visible = preset.count > 0 && intensity > 0
    material.color.setHex(type === 'snow' || type === 'cold' ? 0xf1f7ff : 0xb9d8ec)
    material.size = type === 'snow' ? 0.12 : type === 'cold' ? 0.07 : 0.055
    material.opacity = type === 'snow' ? 0.9 : 0.72
    const count = Math.floor(Math.min(capacity, preset.count * intensity))
    for (let i = 0; i < capacity; i++) {
      const j = i * 3
      positions[j] = (Math.random() - 0.5) * 44
      positions[j + 1] = Math.random() * 24
      positions[j + 2] = (Math.random() - 0.5) * 44
    }
    geometry.setDrawRange(0, count)
    geometry.attributes.position.needsUpdate = true
    return type
  }

  function update(time, x, z) {
    if (disposed) return
    const preset = PRESETS[type]
    const attr = geometry.attributes.position
    const count = geometry.drawRange.count
    const wind = type === 'storm' ? 5.5 : type === 'rain' ? 1.8 : 0.55
    for (let i = 0; i < count; i++) {
      const j = i * 3
      positions[j] += wind * 0.016 * intensity
      positions[j + 1] -= preset.speed * 0.016 * intensity
      positions[j + 2] += Math.sin(time * 0.7 + i) * (type === 'snow' ? 0.018 : 0.002)
      if (positions[j + 1] < -1) {
        positions[j] = (Math.random() - 0.5) * 44
        positions[j + 1] = 20 + Math.random() * 5
        positions[j + 2] = (Math.random() - 0.5) * 44
      }
    }
    attr.needsUpdate = true
    particles.position.set(x, 0, z)

    if (scene.fog) {
      scene.fog.near = baseFogNear + preset.fog * 12
      scene.fog.far = baseFogFar - preset.fog * 26
    }
    if (type === 'storm') {
      const phase = time - lastThunder
      if (phase > 7 + (Math.sin(time * 0.17) + 1) * 5) lastThunder = time
      const pulse = Math.max(0, 1 - Math.abs(time - lastThunder - 0.12) * 8)
      flash.intensity = pulse * 2.4 * intensity
      renderer.toneMappingExposure = 1 + pulse * 0.16
    } else {
      flash.intensity = 0
      renderer.toneMappingExposure = 1
    }
    if (type === 'heat') material.opacity = 0.08
    else if (type === 'cold') material.opacity = 0.48
    else material.opacity = type === 'snow' ? 0.9 : 0.72
  }

  function dispose() {
    disposed = true
    scene.remove(particles, flash)
    geometry.dispose()
    material.dispose()
    if (scene.fog) {
      scene.fog.near = baseFogNear
      scene.fog.far = baseFogFar
    }
    if (scene.background?.copy) scene.background.copy(baseBackground)
  }

  set('clear')
  return { set, update, dispose, get type() { return type } }
}

export const weatherTypes = Object.freeze(Object.keys(PRESETS))
