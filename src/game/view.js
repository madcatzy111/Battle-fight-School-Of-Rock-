import { readWorldGrid, zoneAt } from './worldGrid.js'
import * as T from 'three'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { createWeather } from './weather.js'

const { sin, cos, PI } = Math,
  V = T.Vector3
export const uniforms = ['#1b76d6', '#ce3a2a', '#008474', '#834bb0']
export async function loadPack(worldUrl = 'world/sor279.bin?v=84') {
  const url = new URL(worldUrl, document.baseURI)
  // Parse the large 80x80 world away from the UI thread. This keeps Android
  // Chrome responsive while the compressed world is downloaded and decoded.
  if (typeof Worker === 'function') {
    return await new Promise((resolve, reject) => {
      let settled = false
      const worker = new Worker(new URL('./world.worker.js', import.meta.url), {
        type: 'module',
        name: 'battle-fight-world-loader',
      })
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        clearTimeout(timeout)
        worker.terminate()
        callback(value)
      }
      const timeout = setTimeout(
        () => finish(reject, new Error('โหลดแผนที่เกิน 35 วินาที กรุณาตรวจสอบอินเทอร์เน็ต')),
        35000,
      )
      worker.onmessage = ({ data }) => {
        if (data?.ok && data.world) finish(resolve, data.world)
        else finish(reject, new Error(data?.error || 'อ่านข้อมูลแผนที่ไม่สำเร็จ'))
      }
      worker.onerror = (event) =>
        finish(reject, new Error(event.message || 'ระบบอ่านแผนที่ใน Worker ไม่สำเร็จ'))
      worker.postMessage({ url: url.href })
    })
  }

  // Compatibility fallback for browsers without module workers.
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'force-cache' })
    if (!response.ok) throw Error('โหลดแผนที่ไม่สำเร็จ HTTP ' + response.status)
    const bytes = await response.arrayBuffer()
    if (!bytes.byteLength) throw Error('ไฟล์แผนที่ว่างเปล่า')
    let jsonText
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      jsonText = await new Response(stream).text()
    } else {
      jsonText = new TextDecoder().decode(gunzipSync(new Uint8Array(bytes)))
    }
    const data = JSON.parse(jsonText)
    if (!data?.zones || !data?.tiles || !data?.models || !data?.meshes) {
      throw Error('ข้อมูลแผนที่ไม่ครบหรือเวอร์ชันไม่ตรงกัน')
    }
    return data
  } catch (error) {
    if (error?.name === 'AbortError') throw Error('โหลดแผนที่เกิน 30 วินาที กรุณาตรวจสอบอินเทอร์เน็ต')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

// Combine the exported Blender parts without tessellating or decimating in JS.
function geometry(db, key, shirt, hair, tintKey) {
  const vertices = [],
    normals = [],
    colors = [],
    finish = [],
    indices = []
  const mat = new T.Matrix4(),
    axis = new T.Matrix3(),
    v = new V()
  for (const [type, paint, x, y, z, w, h, d, a, b, c, e] of db.models[key]) {
    const [p, n, faces] = db.meshes[type],
      base = vertices.length / 3
    mat.compose(new V(x, y, z), new T.Quaternion(a, b, c, e), new V(w, h, d))
    axis.getNormalMatrix(mat)
    const [hex, r, m, light] = db.paints[paint]
    const palette = tintKey ? JSON.parse(tintKey) : {}
    const tint = new T.Color(
      palette[paint] || (paint === 'shirt' && shirt) || (paint === 'hair' && hair) || '#' + hex,
    )
    const fx =
      paint === 'water'
        ? 1
        : paint === 'asphalt'
          ? 2
          : paint === 'mortar' && y < 0
            ? 3
            : paint === 'grass'
              ? 4
              : paint === 'glass' || paint === 'window'
                ? 5
                : ['moss', 'leaf', 'fern'].includes(paint)
                  ? 6
                  : 0
    for (let i = 0; i < p.length; i += 3) {
      v.fromArray(p, i).applyMatrix4(mat)
      vertices.push(v.x, v.y, v.z)
      v.fromArray(n, i).applyNormalMatrix(axis)
      normals.push(v.x, v.y, v.z)
      colors.push(tint.r, tint.g, tint.b)
      finish.push(r, m, light, fx)
    }
    for (const i of faces) indices.push(base + i)
  }
  const g = new T.BufferGeometry()
  for (const [attr, array] of Object.entries({
    position: vertices,
    normal: normals,
    color: colors,
    finish,
  }))
    g.setAttribute(attr, new T.Float32BufferAttribute(array, attr === 'finish' ? 4 : 3))
  g.setIndex(indices)
  g.computeBoundingSphere()
  return g
}

function surfaces(time, night) {
  const material = new T.MeshStandardMaterial({ vertexColors: true })
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: time, uNight: night })
    s.vertexShader =
      `attribute vec4 finish;varying vec4 coat; varying vec3 wp;
    ` +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      coat=finish;
      vec4 absolutePos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        absolutePos=instanceMatrix*absolutePos;
      #endif
      wp=(modelMatrix*absolutePos).xyz;
      #include <project_vertex>`,
      )
    s.fragmentShader =
      `uniform float uTime,uNight;
      varying vec4 coat;varying vec3 wp;
      float grain(vec2 p){
        vec3 v=fract(vec3(p.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
      }
      float noise2(vec2 p){
        vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
      }
      ` +
      s.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `
      #include <metalnessmap_fragment>
      roughnessFactor=coat.x; metalnessFactor=coat.y;
      totalEmissiveRadiance+=diffuseColor.rgb*coat.z*(.46+uNight*1.6);
      vec2 q=wp.xz;
      float fleck=grain(floor(mod(q,32.)*93.));
      if(coat.w>.5&&coat.w<1.5){
        float rip=noise2(q*vec2(1.3,5.3)+vec2(uTime*.56,uTime*.81));
        float fine=noise2(q*vec2(3.,17.)-vec2(uTime,uTime*1.12));
        float glint=smoothstep(1.39,1.76,rip+fine);
        diffuseColor.rgb=mix(vec3(.008,.207,.248),vec3(.04,.65,.6),rip*.54+fine*.27);
        totalEmissiveRadiance+=vec3(.59,.82,.78)*glint*(1.-uNight*.72);
      }else if(coat.w>1.5&&coat.w<2.5){
        diffuseColor.rgb*=.69+fleck*.34+noise2(q*.7)*.28;
        roughnessFactor+=.15*noise2(q*1.2);
      }else if(coat.w>2.5&&coat.w<3.5){
        vec2 tile=q*vec2(1.14,1.85);
        tile.x+=mod(floor(tile.y),2.)*.5;
        vec2 uv=fract(tile);uv=min(uv,1.-uv);
        float grout=smoothstep(.004,.024,min(uv.x,uv.y));
        diffuseColor.rgb*=mix(.6,1.,grout)*(.78+.17*grain(mod(floor(tile),64.))+.12*fleck+.1*noise2(q*3.));
      }else if(coat.w>3.5&&coat.w<4.5){
        diffuseColor.rgb*=.65+noise2(q*.39)*.5+fleck*.3;
      }else if(coat.w<.5&&coat.x>.5){
        vec2 uv=mod(vec2(wp.x+wp.z,wp.y),32.);
        diffuseColor.rgb*=.936+.086*noise2(uv*31.)+.045*grain(floor(uv*77.));
      }else if(coat.w>5.5){
        vec2 canopy = wp.xz + vec2(wp.y*.62,wp.y*.77);
        float cluster=noise2(canopy*4.7);
        float leaves=noise2(canopy*18.3);
        diffuseColor.rgb*=.47+.9*cluster+.39*leaves;
        totalEmissiveRadiance+=vec3(.08,.096,.014)*smoothstep(1.32,1.53,cluster+leaves)*(1.-uNight);
      }else if(coat.w>4.5){
        diffuseColor.rgb+=vec3(.16,.22,.28)*pow(fract(wp.y/3.56),2.);
        totalEmissiveRadiance+=vec3(.92,.47,.14)*uNight*step(.49,grain(floor(wp.xz*.3)+floor(wp.y/3.56)));
      }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      if(coat.w>.5&&coat.w<1.5){
        normal=normalize(normal+vec3(.14*sin(wp.x*3.+wp.z*8.+uTime*2.),.1*cos(wp.z*16.+uTime*2.4),0.));
      }`,
        )
  }
  return material
}

export function createView(canvas, db) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.08, 155)
  const time = { value: 0 },
    night = { value: 0 },
    mat = surfaces(time, night),
    cache = new Map()
  const world = readWorldGrid(db)
  const small = matchMedia('(pointer:coarse)').matches
  const sun = new T.DirectionalLight(0xffe1b7, 2.34),
    hemi = new T.HemisphereLight(0xfff5ef, 0xe4b0a1, 1.81)
  scene.add(hemi, sun, sun.target)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -23, right: 23, bottom: -23, top: 23, near: 0.1, far: 105 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.023
  scene.background = new T.Color(0xffe7c9)
  scene.fog = new T.Fog(0xffe7c9, 19, small ? 52 : 65)
  const daylight = new T.Color(0x9cdafa),
    moon = new T.Color(0x203153),
    weather = createWeather(scene, camera, renderer, small)
  function resize() {
    // Match the actual visible layout viewport after Android browser chrome/orientation changes.
    const w = Math.max(1, Math.round(canvas.clientWidth || document.documentElement.clientWidth || innerWidth))
    const h = Math.max(1, Math.round(canvas.clientHeight || document.documentElement.clientHeight || innerHeight))
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.0 : 1.5))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  window.addEventListener('orientationchange', resize)
  window.visualViewport?.addEventListener('resize', resize)
  resize()
  function get(key, shirt = '', hair = '', palette = '') {
    const id = key + shirt + hair + palette
    if (!cache.has(id)) cache.set(id, geometry(db, key, shirt, hair, palette))
    return cache.get(id)
  }
  function mesh(key, shirt, hair, palette) {
    const ob = new T.Mesh(get(key, shirt, hair, palette), mat)
    ob.castShadow = ob.receiveShadow = true
    return ob
  }
  function human(color, hair, look = {}) {
    const skin = ['#d1926d', '#f0b889', '#b77351', '#8f513d', '#61392b'][look.skin || 0]
    const shoes = ['#192337', '#a7352a', '#d8dad3', '#187884'][look.shoe || 0]
    const root = new T.Group(),
      bones = {}
    function attach(name) {
      if (bones[name]) return bones[name]
      const [parent, ...xyz] = db.joints[name]
      const outfit = look.palette || {}
      const palette = name.startsWith('shin')
        ? { rubber: shoes }
        : name === 'face'
          ? { skin, strand: hair || '#513432' }
          : /^(wrist|arm|trunk|thigh)/.test(name)
            ? {
                ...outfit,
                skin,
                shirt: outfit.shirt || color || '#2063a8',
                denim: outfit.denim || '#27374c',
                lining: outfit.lining || outfit.shirt || color || '#102946',
              }
            : {}
      const ob = mesh(
        name,
        /^(trunk|arm)/.test(name) ? color : '',
        name === 'face' ? hair : '',
        JSON.stringify(palette),
      )
      ob.position.fromArray(xyz)
      ;(parent ? attach(parent) : root).add(ob)
      bones[name] = ob
      return ob
    }
    for (const name in db.joints) attach(name)
    const cap = mesh('cap'),
      bag = mesh('satchel')
    bones.face.add(cap)
    bones.trunk.add(bag)
    cap.visible = bag.visible = false
    const face = bones.face
    root.scale.set(0.84, 1, 0.95)
    face.scale.set([0.73, 0.55, 0.655][look.face || 0], [0.66, 0.582, 0.622][look.face || 0], 0.655)
    if (look.style) face.add(mesh(['', 'longHair', 'quiff'][look.style], '', hair))
    if (look.glasses) face.add(mesh('glasses'))
    if (look.studs) face.add(mesh('studs'))
    if (look.watch) bones.wristL.add(mesh('watch'))
    if (look.headset) face.add(mesh('headset'))
    if (look.chain) bones.trunk.add(mesh('chain'))
    const glow = mat.clone()
    glow.onBeforeCompile = mat.onBeforeCompile
    glow.emissive.setHex(0xff7615)
    glow.emissiveIntensity = 0.47
    let illuminating = false
    function aura(on) {
      if (illuminating === on) return
      illuminating = on
      root.traverse((o) => {
        if (o.isMesh) o.material = on ? glow : mat
      })
    }
    scene.add(root)
    return { root, bones, cap, bag, aura, glow }
  }

  const labels = new Map(),
    pools = {},
    roads = [],
    instances = [],
    blockers = [],
    nearby = []
  const eye = new V(),
    basePoint = new V(),
    sight = new T.Line3(),
    temp = new T.Matrix4(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere()
  const signs = new T.Group()
  scene.add(signs)
  function label(text, kind) {
    const id = kind + text
    if (!labels.has(id)) {
      const cn = document.createElement('canvas')
      cn.width = 768
      cn.height = 128
      const c = cn.getContext('2d')
      c.fillStyle =
        { mini: '#067562', inn: '#a32c2a', hall: '#80131c', garage: '#183648' }[kind] || '#163768'
      c.fillRect(0, 0, 768, 128)
      c.strokeStyle = '#ffdc87'
      c.lineWidth = 4
      c.strokeRect(5, 5, 758, 118)
      c.fillStyle = '#fff4cf'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.font = '500 73px Kanit, sans-serif'
      if (kind === 'portico') {
        c.font = '500 65px Kanit,sans-serif'
        c.fillText(text, 384, 49, 735)
        c.font = '500 24px Kanit,sans-serif'
        c.fillStyle = '#f6c170'
        c.fillText(
          text.includes('ริเวอร์')
            ? 'RIVERSIDE TECHNICAL COLLEGE'
            : 'SCHOOL OF ROCK   •   TECHNICAL COLLEGE',
          384,
          99,
          696,
        )
      } else c.fillText(text, 384, 68, 725)
      const tex = new T.CanvasTexture(cn)
      tex.colorSpace = T.SRGBColorSpace
      labels.set(id, new T.MeshBasicMaterial({ map: tex }))
    }
    return labels.get(id)
  }
  // Use the same authored flat fascia mesh for every painted sign.
  const plaque = get('sign')
  plaque.setAttribute('uv', new T.Float32BufferAttribute(db.signUV, 2))
  function sign(text, kind = 'hub') {
    return new T.Mesh(plaque, label(text, kind))
  }
  const rails = new T.Group()
  scene.add(rails)
  let lastX = 1e8,
    lastZ = 1e8,
    streamGeneration = 0
  async function stream(x, z, force = false) {
    if (!force && Math.hypot(lastX - x, lastZ - z) < 5) return
    const generation = ++streamGeneration
    lastX = x
    lastZ = z
    roads.length = instances.length = blockers.length = nearby.length = 0
    signs.clear()
    rails.clear()
    let trackCount = 0
    for (const [a, b, horizontal] of db.tracks) {
      if (Math.hypot(a - x, b - z) < 82) {
        const rail = mesh('track')
        rail.position.set(a, 0, b)
        rail.rotation.y = horizontal ? PI / 2 : 0
        rails.add(rail)
      }
      if (++trackCount % 128 === 0) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        if (generation !== streamGeneration) return
      }
    }
    let stationCount = 0
    for (let i = 0; i < db.rail.length; i++) {
      const line = db.rail[i]
      for (let j = 0; j < line.length; j++) {
        const [a, b] = line[j]
        if (Math.hypot(a - x, b - z) <= 76) {
          const platform = mesh('platform'),
            steps = mesh('stair')
          platform.position.set(a - 4, 0, b)
          steps.position.set(a - 4, 0, b + 17.8)
          rails.add(platform, steps)
          nearby.push({ type: 'station', name: 'บันไดสถานี', city: i, stop: j, x: a - 4, z: b + 23.8 })
          const board = sign('S' + (j + 1) + ' • ' + db.towns[i], 'station')
          board.position.set(a - 4, 10.1, b + 11.8)
          rails.add(board)
        }
        if (++stationCount % 32 === 0) {
          await new Promise((resolve) => requestAnimationFrame(resolve))
          if (generation !== streamGeneration) return
        }
      }
    }
    const { gx, gz } = zoneAt(world, x, z)
    let gateCount = 0
    for (const [a, b, axis] of db.gates) {
      if (Math.hypot(a - x, b - z) < 83) {
        const toll = mesh('toll')
        toll.position.set(a, 0, b)
        toll.rotation.y = axis === 1 ? PI / 2 : 0
        rails.add(toll)
      }
      if (++gateCount % 32 === 0) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        if (generation !== streamGeneration) return
      }
    }
    for (let j = Math.max(0, gz - 1); j <= Math.min(world.rows - 1, gz + 1); j++)
      for (let i = Math.max(0, gx - 1); i <= Math.min(world.columns - 1, gx + 1); i++) {
        const [zone, cx, cz, city] = db.zones[j * world.columns + i]
        if (Math.abs(cx - x) > 289 || Math.abs(cz - z) > 289) continue
        let processedTiles = 0
        for (const [key, dx, dz, r, s, sign, solid] of db.tiles[zone]) {
          if (generation !== streamGeneration) return
          if (++processedTiles % 16 === 0) {
            await new Promise((resolve) => requestAnimationFrame(resolve))
            if (generation !== streamGeneration) return
          }
          const a = cx + dx,
            b = cz + dz,
            dist = Math.hypot(a - x, b - z)
          if (dist > 118) continue
          const anchor = db.anchors[key],
            road = [
              'road',
              'road_approach',
              'express',
              'highway_deck',
              'highway_ramp_up',
              'junction',
              'square',
              'riverwalk',
              'field',
              'canal',
              'sea',
              'viaduct',
            ].includes(key)
          if (anchor || solid) {
            const localX = anchor ? anchor[1] * 0.5 : solid,
              localZ = anchor ? anchor[0] * 0.5 : solid,
              c = Math.abs(cos(r)),
              q = Math.abs(sin(r)),
              halfX = (c * localX + q * localZ) * s,
              halfZ = (q * localX + c * localZ) * s
            blockers.push([a, b, halfX, halfZ])
          }
          if (key === 'canal') nearby.push({ type: 'water', x: a, z: b })
          if (sign || key === 'cart') {
            const offset = anchor
              ? anchor[2]
              : key === 'lamp'
                ? 0.082
                : key === 'portico'
                  ? 0.523
                  : key === 'hub'
                    ? 0.234
                    : key === 'ad'
                      ? 0.132
                      : key === 'atm'
                        ? 0.612
                        : key === 'pump'
                          ? 0.33
                          : 0
            const angle = key === 'lamp' ? PI / 2 : key === 'platform' ? PI / 2 : r
            const xx = a + sin(angle) * offset * s,
              zz = b + cos(angle) * offset * s
            nearby.push({ type: key, name: sign || 'รถเข็น', x: xx, z: zz, city })
            if (sign && key !== 'college' && dist < 49) {
              const board = new T.Mesh(plaque, label(sign, key))
              board.scale.setScalar(
                (key === 'portico'
                  ? 1.508
                  : key === 'lamp'
                    ? 0.38
                    : key === 'college' || key === 'hub'
                      ? 1.28
                      : ['atm', 'pump'].includes(key)
                        ? 0.21
                        : 0.89) * s,
              )
              board.position.set(
                xx,
                (anchor
                  ? anchor[3]
                  : key === 'portico'
                    ? 4.31
                    : key === 'hub'
                      ? 4.03
                      : key === 'ad'
                        ? 4.13
                        : key === 'atm'
                          ? 1.56
                          : key === 'pump'
                            ? 1.51
                            : 2.826) * s,
                zz,
              )
              board.rotation.y = angle
              if (key === 'portico') board.position.z -= 0.54
              signs.add(board)
            }
          }
          if (!road && key !== 'skygarden' && dist > (small ? 51 : 66)) continue
          const tr = new T.Matrix4()
            .makeRotationY(r)
            .scale(new V(s, s, s))
            .setPosition(a, 0, b)
          if (['canal', 'road', 'express', 'highway_deck', 'highway_ramp_up', 'junction'].includes(key))
            roads.push([key, tr])
          if (!pools[key]) {
            const group = new T.InstancedMesh(get(key), mat, 112)
            group.frustumCulled = false
            group.castShadow = !road
            group.receiveShadow = true
            group.instanceMatrix.setUsage(T.DynamicDrawUsage)
            pools[key] = group
            scene.add(group)
          }
          const bounds = pools[key].geometry.boundingSphere.clone().applyMatrix4(tr)
          const seed = Math.abs(Math.round(a * 331 + b * 73 + city * 53))
          const hue = anchor?.length
            ? new T.Color().setHSL(
                ([0.1, 0.47, 0.03, 0.55, 0.23, 0.51, 0.74, 0.62][city] + (seed % 7) * 0.032) % 1,
                0.41,
                0.78,
              )
            : key === 'tree'
              ? new T.Color().setHSL(0.19 + (seed % 17) / 180, 0.38, 0.79)
              : null
          instances.push({ key, tr, bounds, road, dist, hue })
        }
      }
  }
  function render(x, z, hour, t, rain = false, weatherType = null) {
    time.value = t
    weather.set(weatherType || (rain ? 'rain' : 'clear'), 1)
    const light = T.MathUtils.smoothstep(sin(((hour - 6) * PI) / 12), -0.12, 0.32)
    night.value = 1 - light
    scene.background.copy(moon).lerp(daylight, light)
    if (rain) scene.background.lerp(new T.Color(0x6b879d), 0.62)
    scene.fog.color.copy(scene.background).lerp(new T.Color(0xffe9db), 0.32 * light)
    sun.intensity = (rain ? 0.5 : 1) * (0.49 + light * 2.02)
    hemi.intensity = 0.52 + light * 1.29
    sun.position.set(x + 17, 30, z + 14)
    sun.target.position.set(x, 0, z)
    sun.color.set(light > 0.5 ? 0xffe9d1 : 0xffb379)
    hemi.color.set(light > 0.5 ? 0xfff7f4 : 0x7384d2)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      temp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const group of Object.values(pools)) group.count = 0
    sight.set(basePoint.set(x, 1.28, z), camera.position)
    for (const { key, tr, bounds, dist, road, hue } of instances) {
      if (!road && dist < 28) {
        const a = tr.elements[12],
          b = tr.elements[14]
        if (
          [
            'sala',
            'gate',
            'tanks',
            'windmill',
            'clock',
            'stage',
            'beacon',
            'observatory',
            'staff_kiosk',
            'spawn_garage',
            'atm',
            'phone',
            'ad',
          ].includes(key) &&
          Math.hypot(camera.position.x - a, camera.position.z - b) < 4
        )
          continue
        if (key === 'tree' || key === 'cart' || key === 'utility' || key === 'lamp' || key === 'track') {
          const y = key === 'tree' ? 4.6 : key === 'track' ? 7.3 : key === 'cart' ? 2.3 : 3
          sphere.center.set(a, y, b)
          if (
            sight.closestPointToPoint(sphere.center, true, eye).distanceTo(sphere.center) <
            (key === 'tree' ? 3.29 : key === 'track' ? 3.2 : 1.83)
          )
            continue
        } else if (db.anchors[key]) {
          if (
            Math.abs(camera.position.x - a) < 7.9 &&
            Math.abs(camera.position.z - b) < db.anchors[key][0] * 0.5 + 2
          )
            continue
        }
      }
      const group = pools[key]
      sphere.copy(bounds)
      if (dist < 18 && !road) sphere.radius += 4
      if (group.count < 112 && frustum.intersectsSphere(sphere)) {
        if (hue) group.setColorAt(group.count, hue)
        group.setMatrixAt(group.count++, tr)
      }
    }
    for (const group of Object.values(pools)) {
      group.visible = !!group.count
      group.instanceMatrix.needsUpdate = true
      if (group.instanceColor) group.instanceColor.needsUpdate = true
    }
    if (camera.position.y > 18 && camera.position.y < 130) {
      scene.fog.near = camera.position.y * 1.12
      scene.fog.far = scene.fog.near + 80
    } else {
      scene.fog.near = 22
      scene.fog.far = small ? 63 : 77
    }
    weather.update(t, x, z)
    renderer.render(scene, camera)
  }
  return {
    mesh,
    human,
    render,
    camera,
    scene,
    stream,
    roads,
    blockers,
    nearby,
    renderer,
    weather,
    dispose() {
      streamGeneration++
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      window.visualViewport?.removeEventListener('resize', resize)
      for (const geometry of cache.values()) geometry.dispose()
      for (const material of labels.values()) {
        material.map?.dispose()
        material.dispose()
      }
      mat.dispose()
      weather.dispose?.()
      renderer.dispose()
      renderer.forceContextLoss()
    },
    sign,
    rails,
    signs,
  }
}

export function pose(
  actor,
  t,
  speed,
  hit = 0,
  kick = false,
  combo = 0,
  jump = 0,
  swim = false,
  drive = false,
  workType = '',
) {
  const b = actor.bones,
    pace = t * 8.8,
    arc = sin(hit * PI),
    side = combo % 2 ? 1 : -1
  if (workType) {
    const cycle = t * 5.2
    b.trunk.position.y = 0.81 + 0.025 * sin(cycle)
    b.trunk.rotation.set(0.08, 0, 0)
    b.thighL.rotation.set(0, 0, 0)
    b.thighR.rotation.set(0, 0, 0)
    b.shinL.rotation.set(0, 0, 0)
    b.shinR.rotation.set(0, 0, 0)
    b.armL.rotation.set(0.12, 0, -0.14)
    b.armR.rotation.set(0.12, 0, 0.14)
    b.wristL.rotation.set(0, 0, 0)
    b.wristR.rotation.set(0, 0, 0)
    if (workType === 'woodcutting' || workType === 'mining' || workType === 'mechanic') {
      const swing = Math.max(0, sin(cycle)) * 1.18
      b.armR.rotation.x = -0.9 - swing
      b.wristR.rotation.x = -0.55
      b.trunk.rotation.x = 0.16 + swing * 0.16
    } else if (workType === 'farming' || workType === 'planting' || workType === 'fruit') {
      b.trunk.rotation.x = 0.46 + 0.12 * sin(cycle)
      b.armL.rotation.x = -0.48 + 0.18 * sin(cycle)
      b.armR.rotation.x = -0.62 - 0.2 * sin(cycle + 1)
    } else if (workType === 'fishing') {
      b.armL.rotation.x = -0.45 + 0.08 * sin(cycle)
      b.armR.rotation.x = -0.85 + 0.12 * sin(cycle * 0.45)
    } else if (workType === 'craft' || workType === 'crafting') {
      b.armL.rotation.x = -0.5
      b.armR.rotation.x = -0.55 + 0.14 * sin(cycle * 1.5)
    } else if (workType === 'carry') {
      b.armL.rotation.x = -0.62
      b.armR.rotation.x = -0.62
      b.armL.rotation.z = -0.22
      b.armR.rotation.z = 0.22
      b.trunk.rotation.x = -0.08
    }
    return
  }
  b.trunk.position.y = 0.81 + Math.abs(sin(pace)) * 0.049 * speed + sin(t * 2.3) * 0.01 + (drive ? 0.12 : 0)
  b.trunk.rotation.set(
    swim ? 1.14 : drive ? 0.16 : 0.075 * speed - 0.09 * arc,
    arc * 0.48 * side,
    -0.09 * arc * side,
  )
  b.face.rotation.x = swim ? -0.8 : 0.025 * sin(t * 2.6)
  for (const [suffix, s] of [
    ['L', -1],
    ['R', 1],
  ]) {
    const stride = s * sin(pace) * speed,
      action = s === side ? arc : 0
    b['thigh' + suffix].rotation.x = drive
      ? -1.41
      : -stride * 0.61 - jump * (s > 0 ? 0.94 : 0.18) - (kick ? action * (1.73 + combo * 0.09) : 0)
    b['shin' + suffix].rotation.x = drive
      ? 1.2
      : Math.max(0, -stride) * 0.74 + jump * 0.57 + (kick ? action * (1 - hit) * 0.58 : 0)
    b['arm' + suffix].rotation.set(
      drive
        ? -0.96
        : stride * 0.54 - (kick ? -0.36 * arc : action * (1.31 + combo * 0.12)) - 0.09 - jump * 0.3,
      0,
      s * (0.105 + 0.09 * speed + jump * 0.62 + (swim ? 0.81 : 0)),
    )
    const arm = b['arm' + suffix],
      fore = b['wrist' + suffix]
    arm.rotation.order = 'YXZ'
    fore.rotation.y = 0
    fore.rotation.z = 0
    if (!kick && action > 0) {
      const style = (combo - 1) % 8
      arm.rotation.y = s * action * [0.18, 0.48, -0.68, 0.81, -0.34, 0.92, -0.88, 1.14][style]
      arm.rotation.z += s * action * [0.12, 0.22, 1.03, 0.56, -0.42, 0.92, -0.86, 1.24][style]
      fore.rotation.z = s * action * [0.04, 0.18, -1.15, -0.63, 0.72, -0.24, -1.32, 0.94][style]
      b.trunk.rotation.x += action * [0.14, 0.23, -0.12, -0.22, 0.2, -0.16, 0.31, -0.36][style]
    }
    if (kick && action > 0) b['thigh' + suffix].rotation.z = s * arc * (combo % 2 ? 0.48 : 0.17)
    else b['thigh' + suffix].rotation.z = 0
    b['wrist' + suffix].rotation.x = drive
      ? -0.39
      : -0.15 - speed * 0.36 - (s !== side ? arc * 1.12 : arc * 0.31)
  }
}
