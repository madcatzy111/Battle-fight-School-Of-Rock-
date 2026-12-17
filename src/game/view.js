import { readWorldGrid, zoneAt } from './worldGrid.js'
import { cityStyle, buildingScale, cityDrawBudget } from './cityStyle.js'
import * as T from 'three'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'

const { sin, cos, PI } = Math,
  V = T.Vector3
export const uniforms = ['#1b76d6', '#ce3a2a', '#008474', '#834bb0']
export async function loadPack() {
  const response = await fetch('./world/sor279.bin?v=city120v9')
  if (!response.ok) throw Error('โหลดแผนที่ไม่สำเร็จ ' + response.status)
  if (window.DecompressionStream && response.body && !response.headers.get('content-encoding'))
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
  return JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(await response.arrayBuffer()))))
}

// Combine the exported Blender parts without tessellating or decimating in JS.
const proxyShape = (g) => [g.attributes.position.array, g.attributes.normal.array, g.index.array]
const facadePart = proxyShape(new T.BoxGeometry(1, 1, 1))
const foliagePart = proxyShape(new T.SphereGeometry(0.5, 6, 4))
function geometry(db, key, shirt, hair, tintKey, far = false) {
  const vertices = [],
    normals = [],
    colors = [],
    finish = [],
    indices = []
  const mat = new T.Matrix4(),
    axis = new T.Matrix3(),
    v = new V()
  for (const [type, paint, x, y, z, w, h, d, a, b, c, e] of db.models[key]) {
    const [p, n, faces] = far
        ? ['oval', 'bud', 'head', 'tuft'].includes(type)
          ? foliagePart
          : facadePart
        : db.meshes[type],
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
    camera = new T.PerspectiveCamera(49, 1, 0.09, 1300)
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
  renderer.shadowMap.autoUpdate = !small
  let shadowAt = -10
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -23, right: 23, bottom: -23, top: 23, near: 0.1, far: 105 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.023
  scene.background = new T.Color(0xffe7c9)
  const streetLights = [0xffbd78, 0x72dbff, 0xff90c7].map((c) => {
    const bulb = new T.PointLight(c, 0, 14, 1.6)
    scene.add(bulb)
    return bulb
  })
  const horizon = new T.Mesh(
    new T.SphereGeometry(1200, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { dim: night },
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform float dim;
    void main(){
      vec3 d=normalize(v);float h=smoothstep(-.06,.68,d.y);
      vec3 sky=mix(mix(vec3(.95,.84,.72),vec3(.065,.36,.92),h),mix(vec3(.12,.095,.23),vec3(.006,.012,.069),h),dim);
      float sun=max(0.,dot(d,normalize(vec3(17.,30.,14.))));
      gl_FragColor=vec4(sky+vec3(1.,.76,.48)*pow(sun,92.)*(1.-dim),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  horizon.renderOrder = 999
  scene.add(horizon)
  const daylight = new T.Color(0x9cdafa),
    moon = new T.Color(0x203153)
  function resize() {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, small ? 1.15 : 1.55, Math.sqrt((small ? 975000 : 2100000) / (w * h))),
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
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
    const denim = ['#232c40', '#171820', '#515941', '#51769d'][look.pants || 0]
    const root = new T.Group(),
      bones = {}
    function attach(name) {
      if (bones[name]) return bones[name]
      const [parent, ...xyz] = db.joints[name]
      const palette = name.startsWith('shin')
        ? { rubber: shoes, denim }
        : name.startsWith('thigh')
          ? { denim }
          : name === 'face'
            ? { skin, strand: hair || '#513432' }
            : /^(wrist|arm|trunk)/.test(name)
              ? { skin }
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
    if(look.gender===1){
      const skirt=mesh('uniform_skirt')
      skirt.position.y=.94
      root.add(skirt)
    }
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
      c.fillStyle = { mini: '#067562', inn: '#a32c2a', hall: '#80131c', garage: '#183648' }[kind] || '#163768'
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
          text.includes('ริเวอร์') ? 'RIVERSIDE TECHNICAL COLLEGE' : 'SCHOOL OF ROCK   •   TECHNICAL COLLEGE',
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
    lastZ = 1e8
  const distant = Object.fromEntries(
    Object.entries(db.tiles).map(([k, items]) => [
      k,
      items.filter(([id]) => ['skyline', 'skygarden', 'sea', 'field', 'square', 'riverwalk'].includes(id)),
    ]),
  )
  // Reuse linked geometry even on a high-speed rail journey.
  const corridor = (db.ring || []).map(([key, a, y, b, r]) => {
    const o = mesh(key)
    o.position.set(a, y, b)
    o.rotation.y = r
    scene.add(o)
    return o
  })
  const fish = Array.from({length:8},(_,i)=>{const m=mesh('fish'+i%4);scene.add(m);return m})
  const towers = ['garden_spire', 'skyline', 'skygarden']
  const thumbnails = new Map()
  function preview(key, color = '') {
    const id = key + color
    if (thumbnails.has(id)) return thumbnails.get(id)
    if (!db.models[key]) return ''
    const stage = new T.Scene(),
      obj = mesh(key,color,'',JSON.stringify(key==='thighR'?{denim:color}:key==='shinR'?{rubber:color}:{})),
      camera = new T.PerspectiveCamera(35, 1.6, 0.01, 400)
    stage.background = new T.Color(0x142b43)
    const bounds = obj.geometry.boundingSphere
    obj.position.copy(bounds.center).negate()
    const light = new T.DirectionalLight(0xffe6bf, 2.6)
    light.position.set(3, 6, 4)
    stage.add(obj, light, new T.HemisphereLight(0xe3f3ff, 0xd6b89a, 1.8))
    camera.position.set(2.3, 1.27, 2.35).multiplyScalar(bounds.radius)
    camera.lookAt(0, 0, 0)
    const rt = new T.WebGLRenderTarget(160, 100)
    rt.texture.colorSpace = T.SRGBColorSpace
    const bytes = new Uint8Array(64000)
    const last = renderer.getRenderTarget()
    renderer.setRenderTarget(rt)
    renderer.render(stage, camera)
    renderer.readRenderTargetPixels(rt, 0, 0, 160, 100, bytes)
    renderer.setRenderTarget(last)
    rt.dispose()
    const cn = document.createElement('canvas')
    cn.width = 160
    cn.height = 100
    const ctx = cn.getContext('2d')
    for (let i = 0; i < 100; i++)
      ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer, i * 640, 640), 160, 1), 0, 99 - i)
    const url = cn.toDataURL()
    thumbnails.set(id, url)
    return url
  }
  function stream(x, z, force = false) {
    if (!force && Math.hypot(lastX - x, lastZ - z) < 5) return
    for (const ob of corridor) ob.visible = Math.hypot(ob.position.x - x, ob.position.z - z) < 390
    lastX = x
    lastZ = z
    roads.length = instances.length = blockers.length = nearby.length = 0
    signs.clear()
    rails.clear()
    const lamps = []
    for (const [a, b, horizontal] of db.tracks)
      if (Math.hypot(a - x, b - z) < 128) {
        const rail = mesh('track')
        rail.position.set(a, 0, b)
        rail.rotation.y = horizontal ? PI / 2 : 0
        rails.add(rail)
      }
    db.rail.forEach((line, i) =>
      line.forEach(([a, b], j) => {
        if (Math.hypot(a - x, b - z) > 76) return
        const platform = mesh('platform'),
          steps = mesh('stair')
        platform.position.set(a - 4, 0, b)
        steps.position.set(a - db.stairsOffset, 0, b + 17.8)
        rails.add(platform, steps)
        nearby.push({ type: 'station', name: 'บันไดสถานี', city: i, stop: j, x: a - db.stairsOffset, z: b + 23.8 })
        const board = sign('S' + (j + 1) + ' • ' + db.towns[i], 'station')
        board.position.set(a - db.stairsOffset, 10.1, b + 11.8)
        rails.add(board)
      }),
    )
    const { gx, gz } = zoneAt(world, x, z)
    for (const [a, b, axis] of db.gates)
      if (Math.hypot(a - x, b - z) < 83) {
        const toll = mesh('toll')
        toll.position.set(a, 0, b)
        toll.rotation.y = axis === 1 ? PI / 2 : 0
        rails.add(toll)
      }
    for (let j = Math.max(0, gz - 4); j <= Math.min(world.rows - 1, gz + 4); j++)
      for (let i = Math.max(0, gx - 4); i <= Math.min(world.columns - 1, gx + 4); i++) {
        const idx = j * world.columns + i
        const [base, cx, cz, city] = db.zones[idx]
        const zone = base
        if (Math.abs(cx - x) > 1080 || Math.abs(cz - z) > 1080) continue
        const items = (Math.max(Math.abs(cx - x), Math.abs(cz - z)) > 330 ? distant : db.tiles)[zone]
        for (const [key, dx, dz, r, s, sign, solid] of db.infill?.[idx]
          ? items.concat(db.infill[idx])
          : items) {
          const a = cx + dx,
            b = cz + dz,
            dist = Math.hypot(a - x, b - z)
          if (dist > (towers.includes(key) ? 980 : 400) || (dist > 168 && Math.abs(dx) > 192)) continue
          if (
            dist > 168 &&
            !['garden_spire', 'skyline', 'skygarden', 'sea', 'field', 'square', 'riverwalk'].includes(key)
          )
            continue
          const anchor = db.anchors[key],
            road = [
              'road',
              'footpath',
              'road_approach',
              'express',
              'junction',
              'square',
              'riverwalk',
              'field',
              'canal',
              'sea',
              'viaduct',
            ].includes(key)
          if (key === 'lamp' || key === 'ad' || key==='hub') lamps.push({ a, b, dist, key })
          if (dist < 70 && (anchor || solid)) {
            const w = anchor ? anchor[Math.abs(sin(r))>.5?1:0] * .5 : solid,
              h = anchor ? anchor[Math.abs(sin(r))>.5?0:1] * .5 : solid
            blockers.push([a, b, w * s, h * s])
          }
          if (key === 'canal') nearby.push({ type: 'water', x: a, z: b })
          if (dist < 80 && (sign || key === 'cart')) {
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
            nearby.push({ rotation:r, width:anchor?.[0]*s, depth:anchor?.[1]*s, cx:a, cz:b, type: key, name: sign || 'รถเข็น', x: xx, z: zz, city })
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
          if (!road && !towers.includes(key) && dist > (anchor ? (small ? 78 : 107) : small ? 50 : 68))
            continue
          const mass = towers.includes(key) ? [1,buildingScale(city,Math.abs(Math.round(a*331+b*73)),key)[1],1] : [1,1,1]
          const tr = new T.Matrix4()
            .makeRotationY(r)
            .scale(new V(s * mass[0], s * mass[1], s * mass[2]))
            .setPosition(a, 0, b)
          if (['canal', 'road', 'express', 'junction'].includes(key)) roads.push([key, tr])
          const far =
            dist > (towers.includes(key) ? 80 : small ? 31 : 56) &&
            !['sea', 'canal', 'riverwalk'].includes(key)
          const slot = far ? key + '~' : key
          if (!pools[slot]) {
            const group = new T.InstancedMesh(far ? geometry(db, key, '', '', '', true) : get(key), mat, road ? 640 : cityDrawBudget({ mobile: small, distance: far ? 110 : 0 }))
            group.frustumCulled = false
            group.castShadow = !road && !far
            group.receiveShadow = true
            group.instanceMatrix.setUsage(T.DynamicDrawUsage)
            pools[slot] = group
            scene.add(group)
          }
          const bounds = pools[slot].geometry.boundingSphere.clone().applyMatrix4(tr)
          const seed = Math.abs(Math.round(a * 331 + b * 73 + city * 53))
          const district = cityStyle(city, seed)
          // Tint every architectural instance, not only named landmarks.
          // Roads, waterways, trees, and transit keep their authored material.
          const isArchitecture = !road && !['tree', 'lamp', 'sea', 'canal', 'riverwalk', 'express', 'junction', 'road', 'rail', 'train', 'bridge'].includes(key)
          const hue = isArchitecture
            ? new T.Color().setHSL(district.hue, district.saturation, district.lightness)
            : key === 'tree'
              ? new T.Color().setHSL(0.19 + (seed % 17) / 180, 0.38, 0.79)
              : null
          instances.push({ key, slot, tr, bounds, road, dist, hue })
        }
      }
    instances.sort((a, b) => a.dist - b.dist)
    lamps.sort((a, b) => a.dist - b.dist)
    streetLights.forEach((bulb, i) => {
      const l = lamps[i]
      bulb.userData.active = !!l
      if (l) {
        bulb.position.set(l.a, 4, l.b)
        const { gx: lx, gz: lz } = zoneAt(world, l.a, l.b)
        const zoneInfo = db.zones[lz * world.columns + lx]
        const style = cityStyle(zoneInfo?.[3] ?? 0, Math.abs(Math.round(l.a * 17 + l.b * 23)))
        bulb.userData.party=l.key==='ad'||l.key==='hub'
        bulb.color.setHex([0xffa958,0xfff8ed,style.lamp][i%3])
      }
    })
  }
  function render(x, z, hour, t, rain = false) {
    const channel=nearby.find(o=>o.type==='water'&&Math.hypot(o.x-x,o.z-z)<34)
    fish.forEach((m,i)=>{
      m.visible=!!channel
      if(!channel)return
      const a=t*.41+i*1.33
      m.position.set(channel.x+Math.sin(a)*(5+i),-.61+.036*sin(t+i),channel.z+Math.cos(a)*16)
      m.rotation.y=Math.atan2(Math.cos(a)*(5+i),-Math.sin(a)*16)
    })
    time.value = t
    const light = T.MathUtils.smoothstep(sin(((hour - 6) * PI) / 12), -0.12, 0.32)
    night.value = 1 - light
    scene.background.copy(moon).lerp(daylight, light)
    if (rain) scene.background.lerp(new T.Color(0x6b879d), 0.62)
    horizon.position.copy(camera.position)
    sun.intensity = (rain ? 0.5 : 1) * (0.87 + light * 1.64)
    hemi.intensity = 1.56 + light * 0.25
    sun.position.set(x + 17, 30, z + 14)
    sun.target.position.set(x, 0, z)
    sun.color.set(light > 0.5 ? 0xffe9d1 : 0xffb379)
    hemi.color.set(light > 0.5 ? 0xfff7f4 : 0x94abef)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(temp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const group of Object.values(pools)) group.count = 0
    sight.set(basePoint.set(x, 1.28, z), camera.position)
    for (const { key, slot, tr, bounds, dist, road, hue } of instances) {
      if (scene.userData.shop && !road) {
        const d=scene.userData.shop
        if (Math.abs(tr.elements[12]-d.cx)<.1 && Math.abs(tr.elements[14]-d.cz)<.1) continue
      }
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
      const group = pools[slot]
      sphere.copy(bounds)
      if (dist < 18 && !road) sphere.radius += 4
      if (group.count < group.instanceMatrix.count && frustum.intersectsSphere(sphere)) {
        if (hue) group.setColorAt(group.count, hue)
        group.setMatrixAt(group.count++, tr)
      }
    }
    for (const group of Object.values(pools)) {
      group.visible = !!group.count
      group.instanceMatrix.needsUpdate = true
      if (group.instanceColor) group.instanceColor.needsUpdate = true
    }
    for (const bulb of streetLights) {
      if (bulb.userData.party) bulb.color.setHSL((t*.13)%1,.91,.64)
      bulb.intensity=bulb.userData.active ? night.value*(bulb.userData.party?105+38*sin(t*3):93) : 0
    }
    if (small && (t - shadowAt > 0.14 || t < shadowAt)) {
      renderer.shadowMap.needsUpdate = true
      shadowAt = t
    }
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
    preview,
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
) {
  const b = actor.bones,
    pace = t * 8.8,
    arc = sin(hit * PI),
    side = combo % 2 ? 1 : -1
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
      const style = combo % 4
      arm.rotation.y = s * action * [0.18, 0.48, -0.68, 0.81][style]
      arm.rotation.z += s * action * [0.12, 0.22, 1.03, 0.56][style]
      fore.rotation.z = s * action * [0.04, 0.18, -1.15, -0.63][style]
      b.trunk.rotation.x += action * [0.14, 0.23, -0.12, -0.22][style]
    }
    if (kick && action > 0) b['thigh' + suffix].rotation.z = s * arc * (combo % 2 ? 0.48 : 0.17)
    else b['thigh' + suffix].rotation.z = 0
    b['wrist' + suffix].rotation.x = drive
      ? -0.39
      : -0.15 - speed * 0.36 - (s !== side ? arc * 1.12 : arc * 0.31)
  }
}
