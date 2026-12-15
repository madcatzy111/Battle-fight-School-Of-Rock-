import * as T from 'three'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { readWorldGrid, zoneAt } from './worldGrid.js'

const { sin, cos, PI } = Math,
  V = T.Vector3
export const uniforms = ['#1b76d6', '#ce3a2a', '#008474', '#834bb0']
export async function loadPack() {
  const response = await fetch('./world/sor279.bin?v=5')
  if (!response.ok) throw Error('โหลดแผนที่ไม่สำเร็จ ' + response.status)
  return JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(await response.arrayBuffer()))))
}

// Combine the exported Blender parts without tessellating or decimating in JS.
function geometry(db, key, shirt, hair) {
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
    const tint = new T.Color((paint === 'shirt' && shirt) || (paint === 'hair' && hair) || '#' + hex)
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
      totalEmissiveRadiance+=diffuseColor.rgb*coat.z*(.58+uNight*2.45);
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
  const world = readWorldGrid(db)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.08, 1400)
  const time = { value: 0 },
    night = { value: 0 },
    mat = surfaces(time, night),
    cache = new Map()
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
  scene.fog = new T.Fog(0xffe7c9, small ? 560 : 720, small ? 1050 : 1320)
  const daylight = new T.Color(0xffe6c7),
    moon = new T.Color(0x203153)
  function resize() {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.3 : 1.65))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()
  function get(key, shirt = '', hair = '') {
    const id = key + shirt + hair
    if (!cache.has(id)) cache.set(id, geometry(db, key, shirt, hair))
    return cache.get(id)
  }
  function mesh(key, shirt, hair) {
    const ob = new T.Mesh(get(key, shirt, hair), mat)
    ob.castShadow = ob.receiveShadow = true
    return ob
  }
  function human(color, hair) {
    const root = new T.Group(),
      bones = {}
    function attach(name) {
      if (bones[name]) return bones[name]
      const [parent, ...xyz] = db.joints[name]
      const ob = mesh(name, /^(trunk|arm)/.test(name) ? color : '', name === 'face' ? hair : '')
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
    scene.add(root)
    return { root, bones, cap, bag }
  }
  const labels = new Map(),
    pools = {},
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
      c.fillText(text, 384, 68, 725)
      const tex = new T.CanvasTexture(cn)
      tex.colorSpace = T.SRGBColorSpace
      labels.set(id, new T.MeshBasicMaterial({ map: tex }))
    }
    return labels.get(id)
  }
  // Use the same authored flat fascia mesh for every painted sign.
  const plaque = get('sign')
  plaque.setAttribute('uv', new T.Float32BufferAttribute(db.signUV, 2))
  let lastX = 1e8,
    lastZ = 1e8
  function stream(x, z, force = false) {
    if (!force && Math.hypot(lastX-x,lastZ-z)<5)return
    lastX=x;lastZ=z
    instances.length=blockers.length=nearby.length=0;signs.clear()
    // Only stream nearby cells rather than scanning the entire 6,400-zone world.
    const center=zoneAt(world,x,z)
    for(let gz=Math.max(0,center.gz-2);gz<=Math.min(world.rows-1,center.gz+2);gz++){
      for(let gx=Math.max(0,center.gx-2);gx<=Math.min(world.columns-1,center.gx+2);gx++){
        const entry=db.zones[gz*world.columns+gx]
        if(!entry)continue
        const [zone,cx,cz,city]=entry
        if(Math.abs(cx-x)>world.zoneSize*2.5||Math.abs(cz-z)>world.zoneSize*2.5)continue
        for(const [key,dx,dz,r,s,sign,solid] of db.tiles[zone]){
          const a=cx+dx,b=cz+dz,dist=Math.hypot(a-x,b-z)
          const infrastructure=['bridge','rail_bridge','road_approach','road_bridge_small','track','junction'].includes(key)
          if(dist>(infrastructure?440:320))continue
          const anchor=db.anchors[key]
          const road=['road','junction','square','riverwalk','field','canal','bridge','rail_bridge','road_approach','road_bridge_small','track'].includes(key)
          if(anchor||solid){const w=anchor?anchor[1]*.5:solid,h=anchor?anchor[0]*.5:solid;blockers.push([a,b,w*s,h*s])}
          if(key==='canal')nearby.push({type:'water',x:a,z:b})
          if(key==='road_bridge_small')nearby.push({type:'crossing',x:a,z:b})
          if(sign||key==='cart'){
            const offset=anchor?anchor[2]:key==='lamp'?.082:key==='platform'?1.72:0
            const angle=key==='lamp'?PI/2:key==='platform'?PI/2:r
            const xx=a+sin(angle)*offset*s,zz=b+cos(angle)*offset*s
            nearby.push({type:key,name:sign||'รถเข็น',x:xx,z:zz,city,angle:r})
            if(sign&&dist<49){
              const board=new T.Mesh(plaque,label(sign,key))
              board.scale.setScalar((key==='lamp'?.38:key==='college'?1.24:.87)*s)
              board.position.set(xx,(anchor?anchor[3]:key==='platform'?10.5:2.826)*s,zz)
              board.rotation.y=angle;signs.add(board)
            }
          }
          // Watercraft markers are rendered as interactive vehicle meshes in play.js.
          if(key==='water_scooter'||key==='speedboat')continue
          if(!road&&dist>(small?176:240))continue
          const tr=new T.Matrix4().makeRotationY(r).scale(new V(s,s,s)).setPosition(a,0,b)
          if(!pools[key]){
            const group=new T.InstancedMesh(get(key),mat,small?4096:8192)
            group.frustumCulled=false;group.castShadow=!road;group.receiveShadow=true
            group.instanceMatrix.setUsage(T.DynamicDrawUsage);pools[key]=group;scene.add(group)
          }
          const bounds=pools[key].geometry.boundingSphere.clone().applyMatrix4(tr)
          instances.push({key,tr,bounds,road,dist})
        }
      }
    }
  }
  function render(x, z, hour, t) {
    time.value = t
    const light = T.MathUtils.smoothstep(sin(((hour - 6) * PI) / 12), -0.12, 0.32)
    night.value = 1 - light
    scene.background.copy(moon).lerp(daylight, light)
    scene.fog.color.copy(scene.background)
    sun.intensity = 0.49 + light * 2.02
    hemi.intensity = 0.52 + light * 1.29
    sun.position.set(x + 17, 30, z + 14)
    sun.target.position.set(x, 0, z)
    sun.color.set(light > 0.5 ? 0xffe2ba : 0x849bea)
    hemi.color.set(light > 0.5 ? 0xfff7f4 : 0x7384d2)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      temp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const group of Object.values(pools)) group.count = 0
    sight.set(basePoint.set(x, 1.28, z), camera.position)
    for (const { key, tr, bounds, dist, road } of instances) {
      if (!road && dist < 28) {
        const a = tr.elements[12],
          b = tr.elements[14]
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
      if (group.count < group.instanceMatrix.count && frustum.intersectsSphere(sphere)) group.setMatrixAt(group.count++, tr)
    }
    for (const group of Object.values(pools)) {
      group.visible = !!group.count
      group.instanceMatrix.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  return { mesh, human, render, camera, scene, stream, blockers, nearby, renderer }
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
  aim = false,
  style = 0,
) {
  const b = actor.bones,
    pace = t * 8.8,
    arc = sin(hit * PI),
    side = combo % 2 ? 1 : -1,
    flourish = style===6 ? 1 : 0,
    grapple = style===5 ? 1 : 0,
    heavy = style===4 ? 1 : 0
  b.trunk.position.y = 0.81 + Math.abs(sin(pace)) * 0.049 * speed + sin(t * 2.3) * 0.01 + (drive ? 0.12 : 0)
  b.trunk.rotation.set(
    swim ? 1.14 : drive ? 0.16 : aim ? -0.12 : grapple ? -.45*arc : flourish ? -.2*arc : .075*speed-.09*arc,
    aim ? 0 : arc*.48*side,
    aim ? -.08 : grapple ? .22*arc : flourish ? .28*arc : -.09*arc*side,
  )
  b.face.rotation.x = swim ? -.8 : aim ? -.035 : .025*sin(t*2.6)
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
    let armX=drive?-0.96:stride*.54-(kick?-.36*arc:action*(1.31+combo*.12))-.09-jump*.3
    let armZ=s*(.105+.09*speed+jump*.62+(swim?.81:0))
    if(aim){armX=-.92-(s>0?.12:0);armZ=s*.18}
    if(style===1&&!aim)armX-=action*(s===side?1.5:.35)
    if(style===2&&!aim){armX-=action*1.75;armZ+=s*.22}
    if(style===3&&!aim){armX-=action*2.05;armZ+=s*.32}
    if(heavy&&!aim){armX-=action*1.8;armZ+=s*.34}
    if(grapple&&!aim){armX-=action*1.25;armZ+=s*.6}
    if(flourish&&!aim){armX-=action*(s===1?2.35:1.55);armZ+=s*.8}
    b['arm'+suffix].rotation.set(armX,flourish?arc*s*.45:0,armZ)
    b['wrist'+suffix].rotation.x=drive?-.39:aim?-.68:-.15-speed*.36-(s!==side?arc*1.12:arc*.31)
  }
}
