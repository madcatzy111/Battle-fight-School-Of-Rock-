import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { uniforms, pose } from './view.js'
import { bind } from './controls.js'
import { lobby } from './net.js'
import { sound } from './sound.js'
import { readWorldGrid, zoneAt, roadCenterAt, insideWorld } from './worldGrid.js'
import {
  attend,
  awardCombatXp,
  combatDamage,
  combatXpNeeded,
  canDuel,
  clamp,
  courses,
  foods,
  gain,
  initial,
  jobs,
  lesson,
  loot,
  minLevel,
  shop,
  story,
} from './rules.js'

const { PI, sin, cos, hypot, atan2, floor, abs } = Math
const timeString = (m) =>
  [floor(m / 60) % 24, floor(m) % 60].map((n) => String(n).padStart(2, '0')).join(':')
const modes = ['โลกอิสระ', 'Battle Royale', '4 vs 4', 'แข่งรถ']
const rivals = ['นักเลงข้างถนน', 'เด็กแว้น', 'แก๊งขาสั้น', 'แก๊งมาเฟีย', 'หัวหน้าแก๊ง', 'แก๊งไบค์เกอร์', 'นักเลงตลาด', 'แก๊งช่างกล']
const tabs = ['ตัวละคร','แผนที่','โรงเรียน','งาน RP','ร้านค้า','อุปกรณ์','แก๊ง','แข่งขัน','ตลาด','Official Spawn','คลังอาวุธ','Premium']
const weaponModels = {
  Colt: 'weapon_revolver', 'Glock 17': 'weapon_pistol', 'ลูกโม่': 'weapon_revolver',
  M4A1: 'weapon_rifle', M16: 'weapon_rifle', Shotgun: 'weapon_shotgun',
  'Combat Shotgun': 'weapon_shotgun', Uzi: 'weapon_smg', 'Mini Uzi': 'weapon_smg',
  RPG: 'weapon_rifle', Minigun: 'weapon_smg', Sniper: 'weapon_sniper',
  'ไม้เบสบอล': 'weapon_bat', 'ไม้หน้าสาม': 'weapon_bat',
  'สนับมือ': 'weapon_bat', 'ระเบิด': 'weapon_grenade',
  'ระเบิดขวด': 'weapon_grenade', 'ระเบิดแฟลช': 'weapon_grenade'
}
const itemModels = {
  'ข้าวกะเพรา':'item_food','น้ำเย็น':'item_bottle',
  'ยาฟื้นพลัง':'item_medkit','พักผ่อน':'item_medkit',
  'ขวด':'item_bottle','เก้าอี้':'item_chair',
  'ก้อนหิน':'item_stone','กล่องทอง':'item_golden_crate'
}
const itemIcons = {
  'ข้าวกะเพรา':'./items/food.svg','น้ำเย็น':'./items/water.svg',
  'ยาฟื้นพลัง':'./items/medkit.svg','พักผ่อน':'./items/medkit.svg',
  'ขวด':'./items/water.svg','เก้าอี้':'./items/chair.svg',
  'ก้อนหิน':'./items/stone.svg','ไม้หน้าสาม':'./items/bat.svg',
  'ไม้เบสบอล':'./items/bat.svg','Colt':'./items/pistol.svg',
  'Glock 17':'./items/pistol.svg','ลูกโม่':'./items/pistol.svg',
  'M4A1':'./items/rifle.svg','M16':'./items/rifle.svg',
  'Uzi':'./items/rifle.svg','Mini Uzi':'./items/rifle.svg',
  'Shotgun':'./items/shotgun.svg','Combat Shotgun':'./items/shotgun.svg',
  'Sniper':'./items/rifle.svg','กล่องทอง':'./items/crate-premium.svg'
}

function buildGym(scene, site, index) {
  const root = new Group()
  const accent = ['#e3a33a', '#4e91bf', '#c85b4b', '#55a58b'][index % 4]
  const concrete = new MeshStandardMaterial({ color: '#727a7c', roughness: 0.94 })
  const wall = new MeshStandardMaterial({ color: '#273746', roughness: 0.83 })
  const trim = new MeshStandardMaterial({ color: accent, metalness: 0.22, roughness: 0.54 })
  const dark = new MeshStandardMaterial({ color: '#151b23', roughness: 0.72 })
  const rubber = new MeshStandardMaterial({ color: '#a83d3d', roughness: 0.9 })
  const metal = new MeshStandardMaterial({ color: '#7d898e', metalness: 0.78, roughness: 0.3 })
  const box = (w, h, d, x, y, z, material) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  const cylinder = (radiusTop, radiusBottom, height, x, y, z, material) => {
    const mesh = new Mesh(new CylinderGeometry(radiusTop, radiusBottom, height, 14), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
  box(16, 0.32, 14, 0, 0.12, 0, concrete)
  box(16, 0.38, 14, 0, 4.05, 0, wall)
  box(16, 3.55, 0.48, 0, 2.0, -6.78, wall)
  box(0.48, 3.55, 14, -7.78, 2.0, 0, wall)
  box(0.48, 3.55, 14, 7.78, 2.0, 0, wall)
  box(5.15, 3.55, 0.48, -5.42, 2.0, 6.78, wall)
  box(5.15, 3.55, 0.48, 5.42, 2.0, 6.78, wall)
  for (const x of [-7.5, 7.5]) for (const z of [-6.5, 6.5]) cylinder(0.23, 0.23, 4.3, x, 2.1, z, trim)
  box(15.9, 0.17, 0.34, 0, 3.68, 6.94, trim)
  box(8.2, 0.23, 1.0, 0, 4.55, 7.0, trim)
  const signCanvas = document.createElement('canvas')
  signCanvas.width = 720
  signCanvas.height = 132
  const ctx = signCanvas.getContext('2d')
  ctx.fillStyle = '#182532'
  ctx.fillRect(0, 0, 720, 132)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 12, 132)
  ctx.fillStyle = '#fff4d8'
  ctx.font = 'bold 58px Kanit, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SCHOOL FIGHT GYM', 370, 49)
  ctx.font = '500 29px Kanit, sans-serif'
  ctx.fillText('โรงฝึกทักษะการต่อสู้', 370, 98)
  const signTexture = new CanvasTexture(signCanvas)
  const sign = new Mesh(new PlaneGeometry(7.9, 1.45), new MeshStandardMaterial({ map: signTexture, roughness: 0.72 }))
  sign.position.set(0, 4.55, 7.53)
  root.add(sign)
  for (let i = 0; i < 3; i++) {
    const x = -4.2 + i * 4.2
    cylinder(0.055, 0.055, 2.5, x, 2.55, -0.7, metal)
    cylinder(0.58, 0.66, 1.75, x, 1.65, -0.7, rubber)
    cylinder(0.48, 0.48, 0.12, x, 2.55, -0.7, dark)
    box(1.2, 0.13, 1.15, x, 0.39, -0.7, dark)
  }
  // A small free-weight rack makes the room read as a real training space.
  box(0.2, 1.7, 0.2, 5.4, 0.95, -3.2, metal)
  box(0.2, 1.7, 0.2, 6.9, 0.95, -3.2, metal)
  box(2.1, 0.12, 0.12, 6.15, 1.65, -3.2, metal)
  for (const x of [5.55, 6.75]) cylinder(0.34, 0.34, 0.2, x, 1.65, -3.2, dark)
  root.position.set(site[0] + 22, 0, site[1] + 20)
  scene.add(root)
  const center = { x: root.position.x, z: root.position.z }
  return {
    root,
    bag: { x: center.x, z: center.z - 0.7 },
    blocks(x, z) {
      const dx = x - center.x, dz = z - center.z
      const side = Math.abs(dx) > 7.15 && Math.abs(dx) < 8.5 && Math.abs(dz) < 6.9
      const back = dz < -6.6 && dz > -8.4 && Math.abs(dx) < 7.5
      const front = dz > 6.6 && dz < 8.4 && Math.abs(dx) > 2.65
      return side || back || front
    },
  }
}

export function play({ db, view, player, scooter, taxi, train, waterScooter, boat, $, key, save, profile, online }) {
  const p = Object.assign(initial(profile), save, profile),
    panel = $('panel'),
    audio = sound()
  const peers = new Map(),
    cam = view.camera,
    scene = view.scene
  const hairTones = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
  const world = readWorldGrid(db)
  const places = db.sites,
    home = () => places[p.school],
    v = new Vector3()
  const worldRevision = Number(db.world?.revision || 0)
  if (p.worldRevision !== worldRevision) {
    const spawn = home()
    p.x = spawn[0]
    p.z = spawn[1]
    p.worldRevision = worldRevision
  }
  let waypoint = null, populationZone = -1, cityBanner = -1, cityBannerUntil = 0
  let weaponRoot = null, lastShot = -10, wheelieUntil = 0
  let aimMode=false, slowMode=false, focus=100, combatStyle=0
  let combatStyleUntil=0, grappleTarget=null, autoHealAt=0
  const gyms = places.slice(0, 4).map((site, index) => buildGym(scene, site, index))
  const distance = (o) => hypot(p.x - o.x, p.z - o.z)
  const vehicleForRide = (id) => id===1?scooter:id===2?taxi:id===3?waterScooter:boat
  const roadLane = (x,z) =>
    abs(x-roadCenterAt(world,x,'x'))<6.6 || abs(z-roadCenterAt(world,z,'z'))<6.6
  function safePedPosition(x,z,seed=0) {
    // Multi-ring sidewalk search: never choose a road centre if a safe
    // pedestrian position exists nearby, and reject canal/ocean points first.
    const start=Math.abs(Math.floor(seed))%24
    let best=null
    for(let ring=0;ring<5;ring++){
      const radius=18+ring*10
      for(let step=0;step<24;step++){
        const angle=((step+start)%24)*Math.PI*2/24
        const point={x:x+Math.cos(angle)*radius,z:z+Math.sin(angle)*radius}
        if(!insideWorld(world,point.x,point.z,10)||water(point.x,point.z))continue
        if(!best)best=point
        if(roadLane(point.x,point.z))continue
        if(view.blockers.some(([a,b,w,h])=>abs(a-point.x)<w+1.6&&abs(b-point.z)<h+1.6))continue
        return point
      }
    }
    if(best)return best
    for(let radius=20;radius<=100;radius+=10){
      for(let step=0;step<24;step++){
        const angle=step*Math.PI*2/24
        const point={x:x+Math.cos(angle)*radius,z:z+Math.sin(angle)*radius}
        if(insideWorld(world,point.x,point.z,10)&&!water(point.x,point.z))return point
      }
    }
    return {x,z}
  }
  let theta = -0.26,
    tilt = 0.65,
    zoom = 10,
    targetAngle = PI,
    angle = PI,
    mode = 0,
    team = 0
  let jumpY = 0,
    vy = 0,
    swim = false,
    ride = 0,
    velocity = 0,
    speed = 0,
    steps = 0,
    action = 0,
    didKick = false,
    chain = 0
  let t = 0,
    lastHit = -10,
    lastSave = 0,
    lastUI = -1,
    lastNet = -1,
    noticeTimer,
    foes = [],
    civilians = [],
    drops = [],
    quest = p.savedQuest ? { ...p.savedQuest } : null,
    job = p.savedJob ? { ...p.savedJob, orders: (p.savedJob.orders || []).map(order=>({pickup:[...order.pickup],drop:[...order.drop]})) } : null,
    match
  let wanted = 0,
    wantedTime = 0,
    wantedLook = null,
    police = null,
    backupPolice = [],
    guide,
    station,
    topic = 0,
    selected,
    flag = -1,
    sale = '',
    buy = '',
    sold = '',
    item = '',
    stamp = 0,
    target = ''
  const notice = (text) => {
    clearTimeout(noticeTimer)
    $('message').textContent = text
    $('message').hidden = false
    noticeTimer = setTimeout(() => ($('message').hidden = true), 2850)
    if (panel.open) $('title').textContent = text
  }
  const net = online ? lobby(receive, notice) : null
  const liveCanvas = $('art'),
    brush = liveCanvas.getContext('2d')
  function artwork(fraction) {
    liveCanvas.hidden = false
    const w = liveCanvas.width,
      h = liveCanvas.height
    brush.fillStyle = '#eeddc4'
    brush.fillRect(0, 0, w, h)
    brush.save()
    brush.beginPath()
    brush.rect(0, 0, w * fraction, h)
    brush.clip()
    const sunset = brush.createLinearGradient(0, 0, 0, h)
    sunset.addColorStop(0, '#8057af')
    sunset.addColorStop(0.55, '#ffa067')
    sunset.addColorStop(1, '#268697')
    brush.fillStyle = sunset
    brush.fillRect(0, 0, w, h)
    brush.beginPath()
    brush.arc(w * 0.63, h * 0.45, 21, 0, PI * 2)
    brush.fillStyle = '#ffdf93'
    brush.fill()
    for (let j = 0; j < 22; j++) {
      const y = 30 + sin(j * 4.8) * 27 + 22
      brush.fillStyle = '#24344f'
      brush.fillRect(j * 12, y, 12, 92 - y)
      brush.fillStyle = '#ffcc77'
      brush.fillRect(j * 12 + 4, y + 4, 4, 3)
      brush.fillStyle = '#ffde9188'
      brush.fillRect(w * 0.53 + sin(j) * 18, 95 + j * 2, 19, 1)
    }
    brush.restore()
  }
  const saveGame = () => {
    try {
      if(quest)p.savedQuest={...quest}
      else if(p.savedQuest===undefined)p.savedQuest=null
      if(job)p.savedJob=JSON.parse(JSON.stringify(job))
      else if(p.savedJob===undefined)p.savedJob=null
      localStorage.setItem(key, JSON.stringify(p))
    } catch {
      notice('บันทึกไม่ได้ โปรดตรวจพื้นที่จัดเก็บ')
    }
  }
  const city = () => db.zones[zoneAt(world, p.x, p.z).index]?.[3] ?? 0
  const at = (site, r) => hypot(site[0] - p.x, site[1] - p.z) < r
  function collect(xp, cash) {
    const before = p.level
    gain(p, xp, cash)
    audio.tone(360, 0.25, 880)
    notice(`${p.level > before ? 'เลเวลอัป!  ' : ''}+${xp} EXP  •  +฿${cash}`)
    saveGame()
  }
  const addModel = (k) => {
    const ob = view.mesh(k)
    scene.add(ob)
    return ob
  }
  const ring = addModel('drop')
  const traffic = [
    addModel('sedan'), addModel('pickup_truck'), addModel('sports_car'),
    addModel('taxi'), addModel('thai_bus')
  ]
  traffic[2].scale.setScalar(0.92)
  traffic[4].scale.setScalar(0.78)
  traffic.forEach((car) => (car.visible = false))
  const trafficDrivers = traffic.map((car,index) => {
    const driver=view.human(['#d7a06a','#263b59','#7d3a42','#243c38','#b7b9b7'][index],hairTones[index])
    driver.root.scale.setScalar(.78)
    driver.root.visible=false
    return driver
  })
  ring.visible = false
  function actor(name, color, x, z, kind, hp = 100, level = 1) {
    const variant = kind === 'peer' ? 0 : name.charCodeAt(name.length - 1) % 5
    const av = view.human(color, hairTones[variant]),
      tag = document.createElement('span')
    av.root.scale.setScalar(kind === 'guide' ? 1.07 : kind === 'npc' ? 0.91 + variant * 0.036 : 1)
    av.bag.visible = kind === 'npc' && variant % 2 === 0
    if(kind==='shopkeeper'){
      if(water(x,z)||roadLane(x,z)){
        const safe=safePedPosition(x,z,name.length)
        x=safe.x;z=safe.z
      }
    }else if(kind!=='peer'){
      const safe=safePedPosition(x,z,name.length+kind.length)
      x=safe.x
      z=safe.z
    }
    av.root.position.set(x, 0, z)
    av.root.rotation.y = PI
    av.cap.visible = kind === 'guide' || kind === 'police'
    $('targets').append(tag)
    tag.style.setProperty('--c', color)
    return { ...av, name, kind, x, z, tag, hp, max: hp, level, hit: -10, spawnX: x, spawnZ: z }
  }
  function erase(a) {
    if (!a) return
    scene.remove(a.root)
    a.tag.remove()
    if (a.car) scene.remove(a.car)
  }
  function clear(a) {
    a.forEach(erase)
    a.length = 0
  }
  function drawPortrait() {
    const canvas=$('portrait')
    if(!canvas)return
    const c=canvas.getContext('2d')
    const w=canvas.width,h=canvas.height
    c.clearRect(0,0,w,h)
    const bg=c.createLinearGradient(0,0,w,h)
    bg.addColorStop(0,'#30465b')
    bg.addColorStop(1,'#0c1928')
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    c.fillStyle='#263847'
    c.beginPath();c.ellipse(w*.5,h*.98,w*.48,h*.35,0,0,Math.PI*2);c.fill()
    c.fillStyle='#d69b72'
    c.beginPath();c.ellipse(w*.5,h*.49,w*.25,h*.30,0,0,Math.PI*2);c.fill()
    c.fillStyle=hairTones[p.hair%hairTones.length]
    c.beginPath();c.ellipse(w*.5,h*.34,w*.27,h*.22,0,Math.PI,Math.PI*2);c.fill()
    c.beginPath();c.moveTo(w*.23,h*.36);c.quadraticCurveTo(w*.18,h*.12,w*.47,h*.16)
    c.quadraticCurveTo(w*.74,h*.12,w*.78,h*.37);c.quadraticCurveTo(w*.58,h*.27,w*.43,h*.32)
    c.quadraticCurveTo(w*.32,h*.45,w*.23,h*.36);c.fill()
    c.fillStyle='#352b2b'
    for(const x of [.41,.59]){c.beginPath();c.ellipse(w*x,h*.49,2.6,3.5,0,0,Math.PI*2);c.fill()}
    c.strokeStyle='#6b3c37';c.lineWidth=2;c.beginPath();c.arc(w*.5,h*.59,5,.1,Math.PI-.1);c.stroke()
    if(p.cap){c.fillStyle='#e8b43b';c.beginPath();c.ellipse(w*.5,h*.28,w*.32,5,0,0,Math.PI*2);c.fill()}
    c.strokeStyle='#ffd777';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)
  }
  function replaceAvatar() {
    scene.remove(player.root)
    player = view.human(
      p.uniform ? ['', '#17202a', '#ffe5b5', '#ae404a'][p.uniform] : uniforms[p.school],
      hairTones[p.hair],
    )
    player.cap.visible = p.cap
    player.bag.visible = p.bag
    equipWeapon()
    drawPortrait()
  }
  function equipWeapon() {
    if(weaponRoot){weaponRoot.parent?.remove(weaponRoot);weaponRoot=null}
    const model=weaponModels[p.gear]
    if(!model||!player?.bones?.wristR)return
    weaponRoot=view.mesh(model)
    weaponRoot.scale.setScalar(model==='weapon_bat'?.48:.34)
    weaponRoot.position.set(0,-.08,.12)
    weaponRoot.rotation.set(.08,0,Math.PI*.5)
    player.bones.wristR.add(weaponRoot)
  }
  replaceAvatar()
  function policeUnits() {
    return [...(police ? [police] : []), ...backupPolice]
  }
  function populate() {
    erase(guide)
    guide=null
    clear(civilians)
    drops.forEach((d)=>scene.remove(d.mesh))
    drops=[]
    const i=city(), site=places[i], near=at(site,90)
    const loc=zoneAt(world,p.x,p.z), zone=db.zones[loc.index]
    const x=near?site[0]:zone[1], z=near?site[1]:zone[2]
    station=[p.x,p.z]
    populationZone=loc.index
    const jetMarker=view.nearby.filter(o=>o.type==='water_scooter')
      .sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))[0]
    const boatMarker=view.nearby.filter(o=>o.type==='speedboat')
      .sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))[0]
    waterScooter.visible=!!jetMarker
    boat.visible=!!boatMarker
    if(jetMarker){
      waterScooter.position.set(jetMarker.x,-.18,jetMarker.z)
      waterScooter.rotation.y=jetMarker.angle||0
    }
    if(boatMarker){
      boat.position.set(boatMarker.x,-.2,boatMarker.z)
      boat.rotation.y=boatMarker.angle||0
    }
    if(near){
      guide=actor(i<4?'อาจารย์ • รับเควส':'หัวหน้าชุมชน','#dd8939',x+8,z-7,'guide')
      const team=[
        ['พ่อค้า','#1c9387'],['แม่ค้า','#b04d79'],
        ['ทีมงานเซิร์ฟเวอร์','#d7ad45'],['ช่างประจำโรงรถ','#4a7194']
      ]
      const servicePoints=[
        [x+48,z-43],[x-49,z+54],[x+54,z+5],[x+58,z+48]
      ]
      team.forEach(([name,color],j)=>{
        const [px,pz]=servicePoints[j]
        const n=actor(name,color,px,pz,'npc')
        n.phase=j*2
        civilians.push(n)
      })
      const shopTypes=['seven_store','thai_restaurant','weapon_store','clothing_store',
        'skill_academy','bank','petrol_pump','auto_garage','riverside_market','chinatown_shophouse']
      view.nearby.filter(o=>shopTypes.includes(o.type)&&distance(o)<75).slice(0,3).forEach((o,j)=>{
        const keeper=actor(j%2?'แม่ค้าประจำร้าน':'พ่อค้าประจำร้าน',
          j%2?'#b04d79':'#1c9387',o.x,o.z-1.8,'shopkeeper')
        keeper.phase=j*2
        civilians.push(keeper)
      })
    }else if(zone[0]!=='water'&&!zone[0].startsWith('bridge')){
      for(let j=0;j<2;j++){
        const n=actor(j?'ช่างฝึกงาน':'ชาวเมือง',j?'#4a7194':'#9e3e53',x+(j?18:-18),z+15,'npc')
        n.phase=j*2
        civilians.push(n)
      }
    }
    loot.forEach((name,j)=>{
      const point=safePedPosition(x-6+(j%2)*12,z+5+floor(j/2)*9,j+33)
      const weapon=weaponModels[name]
      const itemModel=itemModels[name]
      const mesh=addModel(weapon||itemModel||'drop')
      const d={name,x:point.x,z:point.z,mesh}
      mesh.position.set(d.x,weapon ? 0.18 : itemModel ? 0.08 : 0.12,d.z)
      if(weapon){mesh.scale.setScalar(.56);mesh.rotation.set(.25,0,-.28)}
      else if(itemModel){mesh.scale.setScalar(name==='เก้าอี้' ? 0.62 : 0.54);mesh.rotation.y=(j%4)*Math.PI/2}
      drops.push(d)
    })
    if(near&&!quest&&!match){
      clear(foes)
      const level=Math.max(1,Math.min(20,1+Math.floor(i/2)))
      foes.push(actor(rivals[(i+2)%rivals.length],'#a7263c',x-14,z-22,'enemy',105+level*18,level))
    }
  }
  function travel(x, z) {
    p.x = x
    p.z = z
    view.stream(x, z, true)
    ride = 0
    velocity = jumpY = vy = 0
    scooter.position.set(x - 1.62, 0, z - 0.68)
    scooter.rotation.y = PI - 0.25
    taxi.position.set(x - 9.4, 0, z - 2)
    taxi.rotation.y = PI
    theta = -0.26
    angle = targetAngle = PI
    populate()
    saveGame()
  }
  travel(...(Number.isFinite(p.x) && Number.isFinite(p.z) ? [p.x, p.z] : home()))
  const netState = () => ({
    x: p.x,
    z: p.z,
    hp: p.hp,
    angle,
    school: p.school,
    name: p.name,
    crew: p.crew,
    mode,
    team,
    cap: p.cap,
    bag: p.bag,
    ride,
    speed,
    attack: action,
    kick: didKick,
    stamp,
    target,
    flag,
    sale,
    buy,
    sold,
    item,
  })
  function receive(id, m) {
    let a = peers.get(id)
    if (!a) {
      a = actor(m.name, uniforms[m.school], m.x, m.z, 'peer')
      peers.set(id, a)
      notice(m.name + ' เข้าร่วมเมือง')
    }
    a.last = t
    a.info = m
    a.x = m.x
    a.z = m.z
    a.hp = m.hp
    a.cap.visible = m.cap
    a.bag.visible = m.bag
    if (a.ride !== m.ride) {
      if (a.car) scene.remove(a.car)
      a.ride = m.ride
      a.car = m.ride ? addModel(m.ride===1?'scooter':m.ride===2?'sedan':m.ride===3?'water_scooter':'speedboat') : null
    }
    if (
      m.target === net.id &&
      m.stamp !== a.stamp &&
      distance(a) < 3.7 &&
      canDuel(m, netState()) &&
      t - (a.damage ?? -1) > 0.3
    ) {
      a.stamp = m.stamp
      a.damage = t
      hurt(m.kick ? 15 : 11)
    }
    if (m.crew && m.flag >= 0 && m.flag < 8) p.land[m.flag] = m.crew
    if (sale && m.item === sale && m.buy === net.id && p.items.includes(sale)) {
      const old = sale
      sale = ''
      p.items.splice(p.items.indexOf(old), 1)
      if (p.gear === old) p.gear = ''
      sold = id
      item = old
      p.money += 100
      notice('ขาย ' + old + ' แล้ว')
      saveGame()
      setTimeout(() => {
        sold = ''
        item = ''
      }, 2400)
    }
    if (m.sold === net.id && buy === id && m.item === a.order && p.money >= 100) {
      buy = ''
      p.money -= 100
      p.items.push(m.item)
      notice('รับ ' + m.item + ' แล้ว')
      saveGame()
    }
  }
  function water(x,z) {
    const loc=zoneAt(world,x,z)
    const zone=db.zones[loc.index]
    const ocean=zone&&(zone[0]==='water'||zone[0].startsWith('shoreline'))
    const inCanal=view.nearby.some(o=>o.type==='water'&&abs(x-o.x)<19.4&&abs(z-o.z)<32)
    const onCrossing=view.nearby.some(o=>o.type==='crossing'&&abs(x-o.x)<32&&abs(z-o.z)<5.7)
    return !!ocean||(inCanal&&!onCrossing)
  }
  function blocked(x,z) {
    const radius = ride === 2 || ride === 4 ? 1.08 : ride ? 0.72 : 0.3
    const wet=water(x,z)
    if(ride>=3&&!wet)return true
    if((ride===1||ride===2)&&wet)return true
    return !insideWorld(world,x,z,2) ||
      gyms.some(gym=>gym.blocks(x,z)) ||
      view.blockers.some(([a,b,w,h])=>abs(a-x)<w+radius&&abs(b-z)<h+radius)
  }
  function move(dx, dz) {
    if (!blocked(p.x + dx, p.z)) p.x += dx
    if (!blocked(p.x, p.z + dz)) p.z += dz
  }
  function drive(id) {
    const previous=ride
    if(id>=3&&!water(p.x,p.z)){
      notice('ต้องลงเรือจากท่าเทียบในคลองหรือพื้นที่น้ำก่อน')
      return
    }
    if((id===1||id===2)&&water(p.x,p.z)){
      notice('นำรถขึ้นจากน้ำก่อน')
      return
    }
    ride=id
    velocity=0
    if(!id){
      const exits=previous>=3?[[24,0],[-24,0],[0,24],[0,-24],[30,12],[-30,12]]:[[1.65,0],[-1.65,0],[0,2.8],[0,-2.8]]
      for(const [dx,dz] of exits){
        const x=p.x+dx,z=p.z+dz
        if(previous>=3&&water(x,z))continue
        if(!blocked(x,z)){p.x=x;p.z=z;break}
      }
    }else{
      const ob=vehicleForRide(id)
      if(!ob.visible){ride=0;return notice('ยานพาหนะยังไม่พร้อมใช้งานที่จุดนี้')}
      p.x=ob.position.x
      p.z=ob.position.z
      targetAngle=angle=ob.rotation.y
      theta=angle-PI
      notice(id>=3?'W / S ขับเรือ • A / D เลี้ยว • E ขึ้นฝั่ง':'W / S เร่ง–ถอย • A / D เลี้ยว • E ลงรถ')
    }
    updateDisguise()
  }
  function crime() {
    if (ride || match || quest || job) return
    const o = [
      ...civilians,
      ...view.nearby.filter((n) => ['inn', 'hall', 'mini', 'garage', 'cart'].includes(n.type)),
    ].find((n) => distance(n) < 3.5)
    if (!o || wanted > 0) return notice('เข้าใกล้ร้านหรือ NPC เมื่อไม่มีดาว')
    if (o.kind === 'npc') {
      if (!o.attacked) {
        o.attacked = true
        o.flee = t + 12
        alertPolice('ทำร้ายชาวบ้าน', 1)
      }
      return notice('ชาวบ้านกำลังแจ้งตำรวจ')
    }
    p.money += o.name === 'ธนาคาร' ? 480 : o.name === 'ร้านทอง' ? 310 : 125
    alertPolice('ก่อเหตุปล้นร้าน', 1)
  }
  function updateDisguise() {
    if (!wanted || !wantedLook) return
    if (p.uniform !== wantedLook.uniform || p.cap !== wantedLook.cap || ride !== wantedLook.ride) {
      wanted = Math.max(1, wanted - 1)
      wantedTime = Math.max(0, wantedTime - 15)
      while (policeUnits().length > wanted && backupPolice.length) erase(backupPolice.pop())
      wantedLook = { uniform: p.uniform, cap: p.cap, ride }
      notice('เปลี่ยนชุดหรือยานพาหนะแล้ว • ลดการจดจำของตำรวจ')
    }
  }
  function alertPolice(reason = 'มีผู้แจ้งเหตุ', severity = 1) {
    const witnesses = civilians.filter((n) => distance(n) < 28)
    for (const witness of witnesses) {
      witness.flee = t + 12
      witness.reported = true
    }
    wanted = Math.min(5, Math.max(1, wanted + severity))
    wantedTime = Math.max(wantedTime, 22 + wanted * 12)
    if (!wantedLook) wantedLook = { uniform: p.uniform, cap: p.cap, ride }
    const wantedNames = ['ตำรวจสายตรวจ', 'ตำรวจจราจร', 'ตำรวจชุดปฏิบัติการ', 'หน่วยปราบจลาจล', 'หน่วยพิเศษ']
    const targetCount = Math.min(5, wanted)
    while (policeUnits().length < targetCount) {
      const i = policeUnits().length
      const cop = actor(
        wantedNames[Math.min(wanted - 1, wantedNames.length - 1)],
        wanted >= 4 ? '#30394c' : '#584234',
        p.x - 3 + i * 1.5,
        p.z + 10 + i * 2,
        'police',
        125 + wanted * 38,
        Math.min(20, wanted + 2),
      )
      if (!police) police = cop
      else backupPolice.push(cop)
    }
    notice(`${reason} • ${'★'.repeat(wanted)} • หลบออกจากระยะสายตาตำรวจ`)
  }
  function release() {
    for (const officer of policeUnits()) erase(officer)
    police = null
    backupPolice = []
    wanted = 0
    wantedTime = 0
    wantedLook = null
  }
  function fail(reason) {
    clear(foes)
    clear(allies)
    quest = match = job = null
    mode = 0
    release()
    p.hp = p.maxHp || 220
    p.sp = 100
    p.money = Math.max(0, p.money - 80)
    travel(...home())
    notice(reason + ' • กลับสถาบัน −฿80')
  }
  function hurt(n) {
    const shield = Math.min(n, p.armor)
    p.armor -= shield
    p.hp = clamp(p.hp - n + shield, 0, p.maxHp || 220)
    $('profile').animate([{ filter: 'brightness(2) sepia(1)' }, { filter: 'none' }], 230)
    if (!p.hp) fail('หมดแรง')
  }
  function wave() {
    const j = quest.wave
    const n = j === 5 ? 1 : 1 + floor(j / 2)
    const level = Math.min(20, Math.max(1, p.combatLevel + (j === 5 ? 2 : floor(j / 2))))
    for (let k = 0; k < n; k++) {
      const f = actor(
        rivals[j - 1],
        j === 5 ? '#2d2232' : '#a4343b',
        p.x + (k - (n - 1) * 0.5) * 2.1,
        p.z - 5 - k,
        'enemy',
        j === 5 ? 320 + level * 18 : 95 + level * 15,
        level,
      )
      if (j === 5) {
        f.root.scale.setScalar(1.24)
        f.cap.visible = true
      }
      foes.push(f)
    }
    notice(j === 5 ? 'LAST BOSS' : 'WAVE ' + j + ' / 4')
  }
  // Restore the saved quest wave after the player's world and actors are ready.
  if(quest){clear(foes);wave()}
  function accept() {
    if (quest || job || match || wanted || ride) return notice('จบกิจกรรมเดิมและลงรถก่อน')
    if (!guide || distance(guide) > 3.4) return notice('ไปหาอาจารย์หรือหัวหน้าชุมชน')
    if (p.level < minLevel[city()]) return notice('ปลดล็อกเลเวล ' + minLevel[city()])
    clear(foes)
    quest={name:story[p.school],wave:1}
    p.savedQuest={...quest}
    panel.close()
    saveGame()
    wave()
  }
  function strike(kick) {
    if (ride || swim || p.sp < 7 || t - lastHit < 0.34 || panel.open) return
    const nextChain = t - lastHit < 1.18 ? (chain % 4) + 1 : 1
    didKick = kick
    lastHit = t
    action = 0.01
    p.sp -= 7
    audio.tone(kick ? 173 : 145, 0.157, 38, 0.4)
    const options = [
      ...foes,
      ...civilians,
      ...[...peers.values()].filter((a) => canDuel(a.info, netState())),
      ...policeUnits(),
    ]
    const reach = shop.slice(0, 12).includes(p.gear) && p.condition > 0 ? 10 : 2.64
    const a = options
      .filter((n) => n.hp > 0 && distance(n) < (n.kind === 'peer' ? 2.64 : reach))
      .sort((a, b) => distance(a) - distance(b))[0]
    if (!a) {
      chain = 0
      return
    }
    if (p.gear) p.condition = clamp(p.condition - 2)
    angle = targetAngle = atan2(a.x - p.x, a.z - p.z)
    if (a.kind === 'peer') {
      chain = 0
      target = [...peers].find(([, n]) => n === a)[0]
      stamp++
      return
    }
    if (a.kind === 'npc') {
      chain = 0
      if (!a.attacked) {
        a.attacked = true
        a.flee = t + 12
        alertPolice('มีชาวบ้านเห็นเหตุทำร้าย', 1)
      }
      a.hp -= combatDamage(p.combatLevel, a.level, kick ? 14 : 10)
      a.root.rotation.z = 0.19
      a.stun = t + 0.27
      if (a.hp <= 0) {
        erase(a)
        civilians.splice(civilians.indexOf(a), 1)
        alertPolice('ชาวบ้านได้รับบาดเจ็บ', 1)
      }
      return
    }
    if (a.kind === 'police') {
      chain = 0
      a.hp -= combatDamage(p.combatLevel, a.level, kick ? 14 : 10)
      a.stun = t + 0.3
      if (a.hp <= 0) {
        erase(a)
        if (a === police) police = backupPolice.shift() || null
        else backupPolice.splice(backupPolice.indexOf(a), 1)
        alertPolice('ทำร้ายเจ้าหน้าที่ตำรวจ', 1)
      }
      return
    }
    chain = nextChain
    const baseDamage = (kick ? 10 : 8) + p.combatLevel * 0.7 + chain * 2 + p.power * 2 +
      (p.gear && p.condition > 0 ? 8 + p.finish : 0)
    a.hp -= combatDamage(p.combatLevel, a.level, baseDamage)
    const levels = awardCombatXp(p, 2 + chain)
    if (levels) notice(`ฝึกต่อสู้เลเวล ${p.combatLevel} • HP สูงสุด ${p.maxHp}`)
    a.root.rotation.z = 0.19
    a.stun = t + 0.27
    if (a.hp <= 0) {
      erase(a)
      foes.splice(foes.indexOf(a), 1)
      awardCombatXp(p, 18 + p.combatLevel)
      collect(16, 28)
      if (!foes.length && quest) {
        if (quest.wave < 5) {
          p.sp = clamp(p.sp + 65)
          p.hp = clamp(p.hp + 15, 0, p.maxHp)
          quest.wave++
          p.savedQuest={...quest}
          saveGame()
          wave()
        } else {
          quest = null
          p.savedQuest=null
          p.items.push('ตราสถาบัน')
          collect(160, 420)
        }
      }
    }
  }
  function updateAI(dt) {
    for (const a of [...foes,...policeUnits()]) {
      const d=distance(a),cop=a.kind==='police'
      if(a===grappleTarget&&t<combatStyleUntil){
        a.root.position.set(a.x,.45+Math.sin((combatStyleUntil-t)*Math.PI)*1.1,a.z)
        a.root.rotation.x=-.9
        continue
      }else if(a===grappleTarget){
        a.root.position.y=0
        a.root.rotation.x=0
        grappleTarget=null
      }
      const chasing=d<(cop?80:quest||match?46:7)&&!swim
      a.root.rotation.z*=.78
      let pace = 0
      if (chasing && !(a.stun > t)) {
        a.root.rotation.y = atan2(p.x - a.x, p.z - a.z)
        if (d > 1.36) {
          const k=Math.min(.2,(dt*(cop?4.1+wanted*.48:2.65+a.level*.075))/d)
          const target=safePedPosition(p.x,p.z,a.level+4)
          const nx=a.x+(target.x-a.x)*k
          const nz=a.z+(target.z-a.z)*k
          for(const [cx,cz] of [[nx,nz],[nx,a.z],[a.x,nz]]){
            if(water(cx,cz)||roadLane(cx,cz))continue
            a.x=cx
            a.z=cz
            pace=1
            break
          }
        } else if(t-a.hit>1.18){
          if(cop){fail('ถูกจับ');return}
          a.hit=t
          a.root.rotation.z=.32
          const heavy=quest?.wave===5||a.level>=p.combatLevel+3
          hurt(combatDamage(a.level,p.combatLevel,heavy?14:7+a.level*.28))
          if(!foes.includes(a))return
        }
      }
      a.root.position.set(a.x, 0, a.z)
      pose(a, t, pace, clamp((t - a.hit) * 2.74, 0, 1))
    }
    if (wanted && policeUnits().length) {
      const closestOfficer = Math.min(...policeUnits().map(distance))
      if (closestOfficer > 48) wantedTime = Math.max(0, wantedTime - dt)
      else wantedTime = Math.max(wantedTime, 10 + wanted * 8)
      if (wantedTime <= 0) {
        release()
        notice('หลบหนีสำเร็จ • ตำรวจยกเลิกการค้นหา')
      }
    }
    if (guide) {
      if (distance(guide) < 9) guide.root.rotation.y = atan2(p.x - guide.x, p.z - guide.z)
      pose(guide, t, 0)
    }
    for (const n of civilians) {
      if(n.kind==='shopkeeper'){
        n.root.position.set(n.spawnX,0,n.spawnZ)
        n.root.rotation.y=PI
        pose(n,t,0)
        continue
      }
      const fleeing=t<n.flee
      const safe=safePedPosition(n.spawnX,n.spawnZ+sin(t*.52+n.phase)*1.7+(fleeing?5:0),n.phase+17)
      n.x=safe.x
      n.z=safe.z
      n.root.position.set(n.x,0,n.z)
      n.root.rotation.y=cos(t*.52+n.phase)>0?0:PI
      pose(n,t,.48)
    }
    for (const d of drops) d.mesh.rotation.y = t * 2
    for (const [id, a] of peers) {
      if (t - a.last > 9) {
        erase(a)
        peers.delete(id)
        continue
      }
      const m = a.info
      a.root.visible = m.ride !== 2 && m.ride !== 4 && distance(a) < 52
      a.root.position.lerp(v.set(m.x, 0, m.z), Math.min(1, dt * 16))
      a.root.rotation.y = m.angle
      if (a.car) {
        a.car.visible = distance(a) < 52
        a.car.position.copy(a.root.position)
        a.car.rotation.y = m.angle
      }
      pose(a, t, m.speed, m.attack, m.kick, 0, 0, false, !!m.ride)
    }

    const currentZone=zoneAt(world,p.x,p.z).index
    if(currentZone!==populationZone&&!quest&&!match)populate()
  }
  function interact() {
    if (ride) return { label: 'ลงรถ', run: () => drive(0) }
    const opts = []
    function option(o, label, run, r = 3.1) {
      if (o && distance(o) <= r) opts.push({ label, run, d: distance(o) })
    }
    const trainingGym = gyms.find((g) => distance(g.bag) < 3.4)
    if (trainingGym && !quest && !match && !job)
      opts.push({ label: 'ฝึกชกกระสอบทราย', run: trainCombat, d: distance(trainingGym.bag) })
    if (!quest && (!match || mode === 3))
      option(scooter.position, 'ขี่สกูตเตอร์', () =>
        p.wear > 0 ? drive(1) : notice('ซ่อมรถที่เมนูโรงเรียน'),
      )
    if(!quest&&!match&&waterScooter.visible)
      option(waterScooter.position,'ขี่สกูตเตอร์น้ำ',()=>drive(3),4.2)
    if(!quest&&!match&&boat.visible)
      option(boat.position,'ขับเรือเร็ว',()=>drive(4),5.2)
    if (!match && !quest)
      option(
        taxi.position,
        p.garage ? 'ขับรถ' : 'ชิงรถ NPC',
        () => {
          drive(2)
          if (!p.garage) alertPolice()
        },
        3.7,
      )
    option(guide, guide?.name, () => menu(2), 3.4)
    for (const d of drops)
      option(
        d,
        'เก็บ ' + d.name,
        () => {
          p.items.push(d.name)
          p.gear=d.name
          equipWeapon()
          scene.remove(d.mesh)
          drops.splice(drops.indexOf(d),1)
          saveGame()
          notice('เก็บ '+d.name+' • ติดตั้งแล้ว')
        },
        1.72,
      )
    for (const o of view.nearby) {
      if (['water', 'lamp'].includes(o.type)) continue
      const service=['spawn_hub','spawn_garage','topup_counter','advertising_board',
        'staff_kiosk','gacha_machine','slot_machine','official_spawn'].includes(o.type)
      const weapons=['weapon_store','weapon_shop'].includes(o.type)
      option(
        o,
        o.type === 'station_stairs' ? 'ขึ้นบันไดสถานีรถไฟฟ้า' :
          o.type === 'platform' ? 'สถานีรถไฟฟ้า' : o.name,
        () => menu(o.type === 'college' ? 2 :
          o.type === 'platform' || o.type === 'station_stairs' ? 1 :
          service ? 9 : weapons ? 10 : 4),
        o.type === 'platform' || o.type === 'station_stairs' ? 4.5 : 3.3,
      )
    }
    return opts.sort((a, b) => a.d - b.d)[0]
  }
  function use() {
    interact()?.run()
  }
  function trainCombat() {
    if (ride || swim || quest || job || match || wanted) return notice('ต้องอยู่ในโรงยิมและไม่มีการต่อสู้หรือการไล่ล่า')
    const gym = gyms.find((g) => distance(g.bag) < 3.4)
    if (!gym) return notice('เดินเข้าไปที่โรงยิมของสถาบันเพื่อฝึก')
    const hour = floor(p.minutes / 60)
    if (p.lastTrainingHour === hour) return notice('ฝึกคาบนี้แล้ว • กลับมาฝึกชั่วโมงถัดไป')
    if (p.money < 85 || p.sp < 30) return notice('ต้องมีเงิน ฿85 และสตามินาอย่างน้อย 30')
    p.money -= 85
    p.sp -= 30
    p.lastTrainingHour = hour
    const levels = awardCombatXp(p, 75)
    saveGame()
    notice(`ฝึกทักษะสำเร็จ • +75 FIGHT EXP${levels ? ` • เลเวล ${p.combatLevel}` : ''}`)
  }
  function jump() {
    if(ride===1){
      if(velocity>4){wheelieUntil=t+1.15;notice('ยกล้อหน้า!')}
      else notice('เร่งเครื่องก่อนยกล้อ')
      return
    }
    if (!ride && !vy && !jumpY && !swim && p.sp >= 11) {
      vy = 6.26
      p.sp -= 11
      audio.tone(180, 0.17, 380)
    }
  }
  function toggleAim() {
    if(panel.open)return
    if(!weaponModels[p.gear])return notice('ติดตั้งอาวุธก่อนเปิดโหมดเล็ง')
    aimMode=!aimMode
    if(aimMode){theta=angle-PI;targetAngle=angle;notice('AIM MODE • กล้องเหนือไหล่ • จุดเล็งพร้อม')}
    else notice('ออกจากโหมดเล็ง')
  }
  function toggleSlow() {
    if(panel.open)return
    if(!slowMode&&focus<18)return notice('FOCUS ยังไม่เพียงพอ')
    slowMode=!slowMode
    notice(slowMode?'FOCUS TIME • SLOW MOTION':'กลับสู่ความเร็วปกติ')
  }
  function grapple() {
    if(panel.open||ride||swim||t-lastHit<.55||p.sp<16)return
    const a=foes.filter(n=>n.hp>0&&distance(n)<2.8).sort((a,b)=>distance(a)-distance(b))[0]
    if(!a)return notice('เข้าประชิดศัตรูก่อนใช้ท่าจับทุ่ม')
    p.sp-=16;lastHit=t;combatStyle=5;combatStyleUntil=t+1.05
    grappleTarget=a;a.stun=t+1.05
    a.hp-=combatDamage(p.combatLevel,a.level,26+p.power*2)
    a.root.rotation.x=-.9;chain=0
    audio.tone(105,.24,42,.48)
    if(a.hp<=0){erase(a);foes.splice(foes.indexOf(a),1);collect(24,38);grappleTarget=null}
    else notice('GRAPPLE • จับทุ่ม!')
  }
  function bboySpecial() {
    if(panel.open||ride||swim||focus<28||t-lastHit<.8)return
    focus-=28;lastHit=t;combatStyle=6;combatStyleUntil=t+1.25
    p.sp=clamp(p.sp-8)
    audio.tone(190,.36,720,.42)
    for(const a of [...foes].filter(n=>n.hp>0&&distance(n)<4.4)){
      a.hp-=combatDamage(p.combatLevel,a.level,22+p.power*3)
      a.stun=t+.95;a.root.rotation.z=.42
      if(a.hp<=0){erase(a);foes.splice(foes.indexOf(a),1);collect(18,24)}
    }
    notice('BREAK DANCE • SPIN ATTACK!')
  }
  function shoot() {
    if(panel.open)return notice('ปิดเมนูก่อนยิง')
    if(!weaponModels[p.gear])return notice('เลือกอาวุธจากเมนูคลังอาวุธก่อน')
    if(t-lastShot<.28)return
    lastShot=t
    const range=aimMode ? 66 : 34, cone=aimMode ? 0.105 : 0.34
    const candidates=[...foes,...policeUnits()]
      .filter(a=>a.hp>0&&distance(a)<range)
      .map(a=>({a,d:distance(a),bearing:atan2(a.x-p.x,a.z-p.z)}))
      .filter(v=>Math.abs(atan2(sin(v.bearing-angle),cos(v.bearing-angle)))<cone)
      .sort((a,b)=>a.d-b.d)
    const targetHit=candidates[0]?.a
    audio.tone(280,.07,110,.22)
    if(targetHit){
      targetHit.hp-=combatDamage(p.combatLevel,targetHit.level,28+p.finish*2)
      targetHit.hit=t
      targetHit.stun=t+.22
      if(targetHit.hp<=0){
        erase(targetHit)
        foes=foes.filter(a=>a!==targetHit)
        backupPolice=backupPolice.filter(a=>a!==targetHit)
        if(targetHit===police)police=null
        collect(35,25)
      }
    }
    if(civilians.some(a=>distance(a)<18&&Math.abs(atan2(sin(atan2(a.x-p.x,a.z-p.z)-angle),cos(atan2(a.x-p.x,a.z-p.z)-angle)))<.5))
      alertPolice('มีเสียงปืนในพื้นที่',1)
    if(ride===1||ride>=3)notice('ยิงขณะขี่ยานพาหนะ')
  }
  const input = bind($, {
    jump,
    shoot,
    toggleAim,
    toggleSlow,
    grapple,
    bboySpecial,
    use,
    menu,
    strike,
    crime,
    camera() {
      tilt = tilt > 0.5 ? 0.23 : 0.74
      zoom = tilt > 0.5 ? 11 : 5.7
    },
    turn(a, b) {
      theta += a
      tilt = clamp(tilt + b, 0.12, 1.29)
    },
    zoom(a) {
      zoom = clamp(zoom + a, 3.4, 18)
    },
  })
  function motion(dt) {
    const [right, down, run] = input(),
      mag = hypot(right, down),
      k = Math.max(1, mag)
    swim = water(p.x, p.z) && !jumpY && !ride
    const sprint = run && p.sp > 1
    speed = mag ? Math.min(1, mag) * (sprint ? 1 : 0.72) : 0
    if (ride) {
      const ob=vehicleForRide(ride)
      const maxSpeed=(ride===1?12:ride===2?20:ride===3?10:14)+Math.min(3,p.rideStyle)
      velocity=clamp(velocity-down*dt*(ride>=3?9:12),-6,maxSpeed)
      velocity *= Math.exp(-dt * (down ? 0.22 : 2.1))
      angle-=right*dt*(ride===4?1.35:1.88)*(velocity<0?-1:1)
      targetAngle = angle
      const diff = angle - PI - theta
      if (mag) theta += atan2(sin(diff), cos(diff)) * Math.min(1, dt * 4)
      const steps = Math.ceil((abs(velocity) * dt) / 0.35)
      for (let i = 0; i < steps; i++)
        move((sin(angle) * velocity * dt) / steps, (cos(angle) * velocity * dt) / steps)
      ob.position.set(p.x,ride>=3?-.18:0,p.z)
      ob.rotation.y=angle
      if(ride===3){waterScooter.rotation.z=Math.sin(t*4)*.035;waterScooter.rotation.x=Math.sin(t*5)*.025}
      if(ride===4){boat.rotation.z=Math.sin(t*1.8)*.025;boat.rotation.x=Math.sin(t*2.2)*.018}
      if (ride === 1) {
        scooter.rotation.x=t<wheelieUntil?-.32:0
        p.wear = clamp(p.wear - abs(velocity) * dt * 0.008)
        if (!p.wear) drive(0)
      }
    } else if (mag && t - lastHit > 0.19) {
      const dx = (right * cos(theta) + down * sin(theta)) / k,
        dz = (down * cos(theta) - right * sin(theta)) / k
      const rate = swim ? 2.44 : sprint ? 6.9 : 3.84
      move(dx * rate * dt, dz * rate * dt)
      targetAngle = atan2(dx, dz)
      const diff = targetAngle - angle
      angle += atan2(sin(diff), cos(diff)) * Math.min(1, dt * 16)
      steps += dt * rate
      if (steps > 1.5) {
        steps = 0
        audio.tone(swim ? 185 : 90, 0.092, 37, 0.11)
      }
    }
    if (vy || jumpY) {
      vy -= 16 * dt
      jumpY += vy * dt
      if (jumpY <= 0) {
        jumpY = 0
        vy = 0
      }
    }
    const tired = Math.min(p.food, p.rest, p.water) < 10
    const drain = swim ? 3 : !ride && mag && sprint ? 9 : t - lastHit > 0.6 ? (tired ? -3 : -10) : 0
    p.sp = clamp(p.sp - drain * dt)
    if (swim && !p.sp) {
      p.sp = 40
      travel(...home())
      notice('หมดแรงในน้ำ • กลับสถาบัน')
    }
    p.food = clamp(p.food - 0.036 * dt)
    p.water = clamp(p.water - 0.057 * dt)
    p.rest = clamp(p.rest - 0.024 * dt)
    player.root.position.set(p.x, jumpY - (swim ? 0.98 : 0), p.z)
    player.root.rotation.y = angle
    player.root.visible = ride !== 2 && ride !== 4
    action = clamp((t - lastHit) / 0.36, 0, 1)
    const poseHit=t<combatStyleUntil
      ? clamp((combatStyleUntil-t)/(combatStyle===6?1.25:1.05),0,1)
      : action
    pose(player,t*(sprint?1.35:1),speed,poseHit,didKick,chain,jumpY*.82,swim,!!ride,aimMode,
      t<combatStyleUntil?combatStyle:0)
    if (didKick && chain === 4 && action < 1) player.root.rotation.y += action * PI * 2
    if(aimMode){angle=targetAngle=theta+PI;player.root.rotation.y=angle}
    const radius=aimMode?5.8:zoom*(ride?1.27:1)
    const shoulder=aimMode ? 0.72 : 0
    cam.position.set(
      p.x+sin(theta)*cos(tilt)*radius+cos(angle)*shoulder,
      .89+sin(tilt)*radius,
      p.z+cos(theta)*cos(tilt)*radius-sin(angle)*shoulder,
    )
    cam.lookAt(p.x+(aimMode?sin(angle)*3.8:0),.91+jumpY*.27,p.z+(aimMode?cos(angle)*3.8:0))
    const location = zoneAt(world, p.x, p.z)
    const column = world.originX + location.gx * world.zoneSize + world.zoneSize * 0.5 - 46
    train.position.set(column,7.83,p.z+((((t*11-p.z)%174)+174)%174)-87)
    train.visible =
      view.nearby.some((n) => n.type === 'platform' && abs(n.x - column) < 7) ||
      (world.railCities.includes(city()) && abs(column - p.x) < 55)

    // Traffic follows the 64m road centres authored by the Blender generator.
    const roadX = roadCenterAt(world, p.x, 'x')
    const roadZ = roadCenterAt(world, p.z, 'z')
    const currentRoadZone = db.zones[zoneAt(world, p.x, p.z).index]
    const laneOffsets = [-3, 0, 3]
    const onEastWestBridge = currentRoadZone?.[0].startsWith('bridgeX')
    traffic.forEach((car, index) => {
      const phase = (t * (7.2 + index * 0.6) + index * 32) % 96
      const travelOffset = phase < 48 ? phase - 24 : 72 - phase
      if (onEastWestBridge) {
        // BridgeX is a horizontal road deck: rotate traffic onto its X axis.
        const x = currentRoadZone[1] + travelOffset
        const z = currentRoadZone[2] - 32 + laneOffsets[index]
        car.visible = Math.abs(currentRoadZone[1] - p.x) < 132
        car.position.set(x, 0, z)
        car.rotation.y = phase < 48 ? PI / 2 : -PI / 2
      } else {
        // City streets and BridgeZ both carry traffic along their north/south axis.
        const z = roadZ + travelOffset
        const x = currentRoadZone?.[0].startsWith('bridgeZ')
          ? currentRoadZone[1] - 32 + laneOffsets[index]
          : roadX + laneOffsets[index]
        const traversable = currentRoadZone && currentRoadZone[0] !== 'water'
        car.visible = !!traversable && Math.abs(x - p.x) < 92
        car.position.set(x, 0, z)
        car.rotation.y = phase < 48 ? 0 : PI
      }
      const driver=trafficDrivers[index]
      driver.root.visible=car.visible
      if(car.visible){
        driver.root.position.set(car.position.x,0,car.position.z-.62)
        driver.root.rotation.y=car.rotation.y
        pose(driver,t,0,0,false,0,0,false,true)
      }
    })
    audio.update(p.mute, velocity, ride, swim || city() === 0 || city() === 5)
  }

  function startJob(i) {
    if(match||quest||wanted||job||ride)return notice('จบกิจกรรมเดิมและลงรถก่อน')
    const cityIndex=[city(),city(),city(),4,4,6,7,1][i]
    const site=db.jobSites?.[String(cityIndex)]||db.jobSites?.[String(city())]
    if(!site)return notice('เมืองนี้ยังไม่มีจุดงานที่กำหนด')
    const board=site.jobBoard||places[cityIndex]
    if(hypot(p.x-board[0],p.z-board[1])>9){
      setWaypoint(board[0],board[1],'บอร์ดงาน • '+db.towns[cityIndex])
      return notice('ไปที่บอร์ดงานของ '+db.towns[cityIndex]+' เพื่อรับงาน')
    }
    const workKeys=['foodPickup','pizzaPickup','parcelPickup','wood','farm','art','transport','garage']
    if(i===0||i===1||i===2){
      const pickups=i===2?[site.parcelPickup]:[...(site.restaurantPoints||[site.foodPickup,site.pizzaPickup])]
      const drops=[...(site.deliveryPoints||[])]
      if(pickups.length<1||drops.length<4)return notice('เส้นทางงานยังไม่สมบูรณ์')
      const shuffled=[...pickups].sort(()=>Math.random()-.5)
      const orders=Array.from({length:4},(_,n)=>({
        pickup:[...shuffled[n%shuffled.length]],
        drop:[...drops[n%drops.length]]
      }))
      job={name:jobs[i],id:i,stage:'pickup',orders,orderIndex:0,
        x:orders[0].pickup[0],z:orders[0].pickup[1],done:0,duration:0}
      panel.close()
      saveGame()
      notice(i===2?'รับพัสดุ 4 จุด • ไปยังคลังรับพัสดุ':'สุ่มร้าน 4 ร้าน • ไปรับออเดอร์แรก')
      return
    }
    const goal=site[workKeys[i]]
    if(!goal||goal.length<2)return notice('ไม่พบสถานที่ทำงานนี้')
    if(i===6){
      const far=db.jobSites?.['0']?.transport||places[0]
      job={name:jobs[i],id:i,stage:'travel',x:far[0],z:far[1],done:0,duration:0}
      panel.close();saveGame();notice('รับงานขนส่ง • เดินทางไปยังปลายทางอีกเมือง')
      return
    }
    job={name:jobs[i],id:i,stage:'work',x:goal[0],z:goal[1],
      duration:[0,0,0,9,15,12,0,20][i],done:0}
    panel.close();saveGame()
    notice(jobs[i]+' • เดินทางไปสถานที่ทำงานจริง')
  }

  function pauseJob() {
    if(!job)return
    p.savedJob=JSON.parse(JSON.stringify(job))
    job=null
    saveGame()
    notice('พักงานแล้ว • สามารถกลับมาทำต่อได้')
  }
  function resumeJob() {
    if(job||quest||match||wanted||ride||!p.savedJob)return
    job={...p.savedJob,orders:(p.savedJob.orders||[]).map(order=>({pickup:[...order.pickup],drop:[...order.drop]}))}
    p.savedJob=null
    saveGame()
    notice('กลับมาทำงานต่อแล้ว • GPS แสดงจุดถัดไป')
  }
  function pauseQuest() {
    if(!quest)return
    p.savedQuest={...quest}
    quest=null
    clear(foes)
    saveGame()
    notice('พักเควสแล้ว • ความคืบหน้าถูกบันทึก')
  }
  function resumeQuest() {
    if(quest||job||match||wanted||ride||!p.savedQuest)return
    quest={...p.savedQuest}
    p.savedQuest=null
    clear(foes)
    wave()
    saveGame()
    notice('กลับมาทำเควสต่อแล้ว')
  }
  const allies = []
  function begin(i) {
    if (quest || job || wanted || match) return notice('ทำกิจกรรมเดิมให้จบก่อน')
    panel.close()
    clear(foes)
    mode = i
    team = p.school % 2
    const [x, z] = places[6]
    const active = [...peers.values()].filter((a) => a.info.mode === i)
    if (i === 2 && active.length)
      team = active.filter((a) => a.info.team === 0).length > active.length / 2 ? 1 : 0
    travel(x, z + (i === 2 && team ? -6 : 0))
    clear(foes)
    match = { x, z, start: t, count: 0, participants: new Set() }
    if (i === 3) {
      scooter.position.set(x - 9.5, 0, z)
      scooter.rotation.y = PI
      drive(1)
      match.path = [
        [x - 9.5, z - 65],
        [x - 9.5, z - 133],
        [x - 9.5, z - 204],
      ]
      notice('ขี่ผ่าน 3 จุดใน 35 วินาที')
    } else {
      const other = [...peers.values()].filter((a) => a.info.mode === i)
      const slots = i === 1 ? 7 : 4
      let n = slots - other.filter((a) => i === 1 || a.info.team !== team).length
      for (let j = 0; j < n; j++) {
        const level = Math.min(20, Math.max(1, p.combatLevel + 1))
        foes.push(actor(rivals[j % rivals.length], '#b03737', x + (j % 2 ? 2 : -2), z - 7 - j * 2, 'enemy', 115 + level * 16, level))
      }
      if (i === 2)
        for (let j = 0; j < 3 - other.filter((a) => a.info.team === team).length; j++) {
          allies.push(actor('ทีมเรา ' + (j + 1), '#1789bf', x - 2 + j * 2, z + 1, 'ally'))
        }
      match.participants = new Set([...peers].filter(([, a]) => a.info.mode === i).map(([id]) => id))
      notice(i === 1 ? 'อยู่ในวงจนเป็นคนสุดท้าย' : 'ทีมสีน้ำเงิน • บอตเติมตำแหน่งว่าง')
    }
  }
  function cancel() {
    mode=0
    quest=job=match=null
    p.savedQuest=null
    p.savedJob=null
    clear(foes)
    clear(allies)
    ring.visible=false
    saveGame()
  }
  function win() {
    cancel()
    collect(95, 210)
  }
  function progress(dt) {
    ring.visible=false
    liveCanvas.hidden=job?.id!==5
    if(job?.id===5&&job.stage==='work')artwork(job.done/12)
    if(job){
      if(job.stage==='pickup'&&distance(job)<5){
        job.done+=dt
        if(job.done>=2){
          const order=job.orders[job.orderIndex]
          job.stage='delivery';job.x=order.drop[0];job.z=order.drop[1];job.done=0
          notice('รับออเดอร์แล้ว • ไปส่งจุด '+(job.orderIndex+1)+'/4')
          saveGame()
        }
      }else if(job.stage==='delivery'&&distance(job)<5){
        job.done+=dt
        if(job.done>=1.4){
          collect(12,22)
          job.orderIndex++
          if(job.orderIndex>=job.orders.length){
            const i=job.id;job=null;p.savedJob=null
            collect(i===2?75:65,i===2?240:210)
            saveGame()
          }else{
            const order=job.orders[job.orderIndex]
            job.stage='pickup';job.x=order.pickup[0];job.z=order.pickup[1];job.done=0
            notice('ส่งสำเร็จ • ไปรับออเดอร์ร้านที่ '+(job.orderIndex+1)+'/4')
            saveGame()
          }
        }
      }else if(job.stage==='travel'&&distance(job)<7){
        job=null;p.savedJob=null
        collect(95,620);saveGame()
      }else if(job.stage==='work'&&distance(job)<4){
        job.done+=dt
        if(job.done>=job.duration){
          const i=job.id;job=null;p.savedJob=null
          if(i===3||i===4)p.resources++
          if(i===5)p.items.push('ภาพวาด')
          collect(i===7?52:36,i===7?160:85+i*9)
          saveGame()
        }
      }
    }
    if (match && mode === 3) {
      const [x, z] = match.path[match.count]
      if (ride && hypot(p.x - x, p.z - z) < 4) match.count++
      if (match.count === 3) {
        win()
        return
      }
      if (t - match.start > 35) {
        cancel()
        notice('หมดเวลา')
        return
      }
    } else if (match) {
      if (mode === 1 && hypot(p.x - match.x, p.z - match.z) > Math.max(3, 36 - (t - match.start) * 0.64))
        hurt(dt * 11)
      if (!match) return
      for (const a of allies) {
        const e = foes[0]
        if (!e) break
        const d = hypot(e.x - a.x, e.z - a.z)
        a.root.rotation.y = atan2(e.x - a.x, e.z - a.z)
        if (d > 1.43) {
          a.x += ((e.x - a.x) * dt * 2.42) / d
          a.z += ((e.z - a.z) * dt * 2.42) / d
        } else if (t - a.hit > 1.21) {
          a.hit = t
          e.hp -= 7
          if (e.hp <= 0) {
            erase(e)
            foes.shift()
          }
        }
        a.root.position.set(a.x, 0, a.z)
        pose(a, t, d > 1.43 ? 0.74 : 0, clamp((t - a.hit) * 3, 0, 1))
      }
      let competing = 0
      for (const [id, a] of peers) {
        if (a.info.mode !== mode) continue
        const opponent = canDuel(a.info, netState())
        if (opponent) competing++
        if (!match.participants.has(id)) {
          match.participants.add(id)
          const pool = opponent ? foes : allies
          if (pool.length) erase(pool.pop())
        }
      }
      if (!foes.length && !competing) win()
    }
    const goal = destination()
    if (goal && distance(goal) < 70) {
      ring.visible = true
      ring.position.set(goal.x, 1.09 + 0.16 * sin(t * 4), goal.z)
      ring.rotation.y = t * 2
    }
  }
  function setWaypoint(x,z,name='จุดหมาย') {
    if(wanted||quest||job||match){
      notice('จบกิจกรรมก่อนตั้งหมุดหมาย')
      return false
    }
    const loc=zoneAt(world,x,z), zone=db.zones[loc.index]
    if(!zone||zone[0]==='water'){
      notice('ตำแหน่งนี้อยู่กลางน้ำ • เลือกพื้นที่บนเกาะ')
      return false
    }
    waypoint={x,z,name}
    panel.close()
    notice('ตั้งหมุด '+name+' แล้ว • เดินทางไปเองได้เลย')
    return true
  }
  function destination() {
    if(job)return {x:job.x,z:job.z}
    if(match&&mode===3){
      const [x,z]=match.path[match.count]
      return {x,z}
    }
    return waypoint
  }
  function portrait(a) {
    const pos = a.root.position
    v.copy(pos)
    v.y += a.kind === 'enemy' ? 2.66 : 2.27
    v.project(cam)
    const top = ((1 - v.y) * innerHeight) / 2
    const show =
      distance(a) < 20 &&
      a.root.visible &&
      abs(v.z) < 1 &&
      abs(v.x) < 0.97 &&
      abs(v.y) < 0.95 &&
      top > (abs(v.x) < 0.38 ? 92 : 130)
    a.tag.hidden = !show
    if (show) {
      a.tag.style.left = (v.x + 1) * 50 + '%'
      a.tag.style.top = (1 - v.y) * 50 + '%'
      a.tag.textContent =
        a.name + (a.kind === 'enemy' || a.kind === 'peer' ? '  ' + Math.ceil(a.hp) + ' HP' : '')
    }
  }
  function map(canvas, full = false) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height
    c.clearRect(0, 0, w, h)
    const centerX = full ? (world.minX + world.maxX) * .5 : p.x
    const centerZ = full ? (world.minZ + world.maxZ) * .5 : p.z
    const scale = full ? Math.min(w / (world.maxX-world.minX), h / (world.maxZ-world.minZ)) : Math.min(w,h)/121
    const mx = x => w*.5 + (x-centerX)*scale, mz = z => h*.5 + (z-centerZ)*scale
    const dot = (x,z,color,r) => {
      c.fillStyle=color;c.beginPath();c.arc(clamp(mx(x),7,w-7),clamp(mz(z),7,h-7),r,0,PI*2);c.fill()
    }
    if(full){
      const colors=['#315e73','#806047','#984c52','#58537c','#4d7654','#327181','#a07c3c','#5d707a']
      const size=world.zoneSize
      c.fillStyle='#123b55'
      c.fillRect(0,0,w,h)
      for(const [key,cx,cz,id] of db.zones){
        c.fillStyle=key==='water'?'#123b55':
          key.startsWith('shoreline')?'#b59a70':
          (key.startsWith('bridgeZ')||key.startsWith('bridgeX'))?'#777d81':
          (colors[id]||'#365e70')
        c.fillRect(mx(cx-size*.5),mz(cz-size*.5),size*scale+.35,size*scale+.35)
      }
      // Draw the actual exported Blender road, boulevard, expressway and rail
      // placements instead of imposing a uniform grid on the whole map.
      const roadTypes=new Set(['road','junction','bridge','road_approach','road_bridge_small'])
      const highwayTypes=new Set(['expressway','expressway_bridge','expressway_ramp'])
      const railTypes=new Set(['track','rail_bridge'])
      const routes={local:[],boulevard:[],highway:[],rail:[]}
      c.lineCap='round'
      for(let index=0;index<db.zones.length;index++){
        const [zone,cx,cz]=db.zones[index]
        for(const [kind,dx,dz,rotation,assetScale] of db.tiles[zone]||[]){
          let route='local',length=54
          if(kind==='boulevard'){route='boulevard'}
          else if(highwayTypes.has(kind)){route='highway';length=kind==='expressway_ramp'?176:256}
          else if(railTypes.has(kind)){route='rail';length=kind==='rail_bridge'?256:54}
          else if(kind==='junction'){length=24}
          else if(!roadTypes.has(kind))continue
          const x=cx+dx,z=cz+dz,half=length*assetScale*.5
          const ex=Math.sin(rotation)*half,ez=Math.cos(rotation)*half
          routes[route].push([x-ex,z-ez,x+ex,z+ez])
          if(kind==='junction')routes.local.push([x-12,z,x+12,z])
        }
      }
      // Batch canvas strokes by road class: detailed route geometry stays cheap
      // to draw even on mobile when the full 6,400-zone map opens.
      for(const [route,color,width] of [
        ['local','#d8d1b9',2.1],['boulevard','#f0e2c0',3.8],
        ['highway','#aab4b8',4.5],['rail','#e8bf68',2.0]
      ]){
        c.beginPath()
        for(const [x1,z1,x2,z2] of routes[route]){
          c.moveTo(mx(x1),mz(z1));c.lineTo(mx(x2),mz(z2))
        }
        c.strokeStyle=color;c.lineWidth=Math.max(.55,width*scale);c.stroke()
      }
      // Mark stations, public service places and the four-store delivery routes.
      for(const [x,z] of places)dot(x,z,'#fff0bd',3.8)
      for(const sites of Object.values(db.jobSites||{})){
        if(sites.jobBoard)dot(sites.jobBoard[0],sites.jobBoard[1],'#ffd451',3.2)
        for(const point of sites.restaurantPoints||[])dot(point[0],point[1],'#e9b06a',2.1)
      }
      places.forEach(([x,z],i)=>{
        c.fillStyle='#fff7df'
        c.font='700 '+Math.max(8,Math.round(w/54))+'px Kanit'
        c.textAlign='center';c.textBaseline='bottom'
        c.fillText(db.towns[i].toUpperCase(),mx(x),mz(z)-7)
      })
      const seen=new Set()
      for(const [zone,cx,cz,city,sub] of db.zones){
        if(!sub||city===undefined)continue
        const token=city+':'+sub
        if(seen.has(token))continue
        seen.add(token)
        c.fillStyle='#f1e3bdaf'
        c.font='500 '+Math.max(6,Math.round(w/105))+'px Kanit'
        c.textAlign='center';c.textBaseline='middle'
        c.fillText(sub,mx(cx),mz(cz)+8)
      }
      c.fillStyle='#e7e7e0';c.font='bold '+Math.max(9,Math.round(w/48))+'px Arial'
      c.textAlign='left';c.textBaseline='top';c.fillText('N',12,10)
      c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=1;c.strokeRect(.5,.5,w-1,h-1)
    } else {
      const roadX=roadCenterAt(world,p.x,'x'),roadZ=roadCenterAt(world,p.z,'z')
      c.strokeStyle='rgba(216,211,191,.85)';c.lineWidth=1.55;c.beginPath()
      for(let j=-2;j<=2;j++){
        const x=roadX+j*world.roadGrid.spacing,z=roadZ+j*world.roadGrid.spacing
        c.moveTo(mx(x),0);c.lineTo(mx(x),h);c.moveTo(0,mz(z));c.lineTo(w,mz(z))
      }
      c.stroke()
      c.fillStyle='#299d9f'
      for(const o of view.nearby)if(o.type==='water')c.fillRect(mx(o.x-19),mz(o.z-32),38*scale,64*scale)
      const loc=zoneAt(world,p.x,p.z),currentZone=db.zones[loc.index]
      if(currentZone&&world.railCities.includes(currentZone[3])){
        const railX=world.originX+loc.gx*world.zoneSize+world.zoneSize*.5-32
        c.fillStyle='#e8bf68';c.fillRect(mx(railX-1.2),0,Math.max(2.2,2.4*scale),h)
      }
      for(const [x,z,a,b] of view.blockers)if(a>3){c.fillStyle='#c6b390';c.fillRect(mx(x-a),mz(z-b),a*2*scale,b*2*scale)}
      if(guide)dot(guide.x,guide.z,'#ffcf42',8)
      for(const a of foes)dot(a.x,a.z,'#f74751',6)
      for(const officer of policeUnits())dot(officer.x,officer.z,'#ff4d55',7)
      for(const a of peers.values())dot(a.x,a.z,'#84ef87',6)
      dot(scooter.position.x,scooter.position.z,'#e0c4fa',5)
      dot(traffic[0].position.x,traffic[0].position.z,'#f0cf83',3.6)
      c.fillStyle='#fff';c.font='bold 20px Arial';c.textBaseline='top';c.fillText('N',10,8)
    }
    const goal=destination()
    if(goal){
      c.beginPath();c.moveTo(mx(p.x),mz(p.z));c.lineTo(mx(goal.x),mz(goal.z))
      c.setLineDash(full?[7,5]:[4,4]);c.strokeStyle='#ffcf48';c.lineWidth=full?2:2.5;c.stroke();c.setLineDash([])
      dot(goal.x,goal.z,'#ffc42b',full?6:10)
    }
    c.save();c.translate(mx(p.x),mz(p.z));c.rotate(-angle);c.fillStyle='#fff';c.beginPath()
    c.moveTo(0,15);c.lineTo(-11,-10);c.lineTo(11,-10);c.fill();c.restore()
  }
    function updateUI() {
    $('user').textContent = p.name + '  ·  ฿' + p.money
    $('level').textContent = String(p.level).padStart(2, '0')
    $('hp').style.width = clamp((p.hp / (p.maxHp || 220)) * 100) + '%'
    $('sp').style.width = p.sp + '%'
    const focusBar=$('focusFill')
    if(focusBar)focusBar.style.width=focus+'%'
    $('reticle').hidden=!aimMode
    $('aim').classList.toggle('active',aimMode)
    $('slow').classList.toggle('active',slowMode)
    $('xp').style.width = p.xp / p.level + '%'
    const cityNow=city()
    if(cityNow!==cityBanner){
      cityBanner=cityNow
      cityBannerUntil=t+3.2
    }
    $('place').textContent=t<cityBannerUntil?db.towns[cityNow]:''
    $('status').textContent =
      `FIGHT LV ${p.combatLevel}/20 • ` +
      (net ? net.status + ' • ' + (peers.size + 1) + ' คน' : 'เล่นคนเดียว') +
      (ride ? ' • ' + Math.round(abs(velocity) * 3.6) + ' กม./ชม.' : '')
    $('clock').textContent = timeString(p.minutes) + ' • ' + floor(p.hp) + ' HP'
    $('warning').textContent = wanted ? '★'.repeat(wanted) : ''
    $('hud').dataset.wanted = wanted ? 'active' : ''
    $('combo').textContent = t - lastHit < 0.9 && chain > 1 ? chain + ' × COMBO' : ''
    selected = interact()
    $('use').hidden = !selected
    $('use').querySelector('span').textContent = selected?.label || ''
    const i = lesson(p.minutes),
      needs = p.food < 15 ? 'หิว' : p.water < 15 ? 'กระหายน้ำ' : p.rest < 15 ? 'ง่วง' : ''
    $('quest').textContent = quest
      ? quest.name +
        ' · ' +
        (quest.wave === 5 ? 'BOSS' : 'WAVE ' + quest.wave + '/4') +
        ' • ' +
        foes.length +
        ' คน'
      : job
        ? job.name +
          ' • ' +
          (job.stage==='pickup'?'รับออเดอร์ '+(job.orderIndex+1)+'/4':
           job.stage==='delivery'?'ส่งออเดอร์ '+(job.orderIndex+1)+'/4':
           job.stage==='travel'?'เดินทางปลายทาง':
           job.duration?Math.ceil(job.duration-job.done)+' วิ':Math.ceil(distance(job))+' ม.')
        : match
          ? modes[mode] +
            ' • ' +
            (mode === 3
              ? match.count + '/3  ' + Math.ceil(35 - t + match.start) + ' วิ'
              : foes.length +
                ' คู่ต่อสู้' +
                (mode === 1 ? ' • วง ' + Math.max(3, floor(36 - (t - match.start) * 0.64)) + ' ม.' : ''))
          : needs ||
            (i >= 0 && floor(p.minutes / 60) !== p.lastClass
              ? 'คาบเรียน • ' + courses[i] + '  › เมนูโรงเรียน'
              : 'ไปที่จุดสีทองเพื่อรับเควส')
    map($('mini'))
    for(const car of traffic)if(car.visible){
      const cx=car.position.x,cz=car.position.z
      const ctx=$('mini').getContext('2d')
      const w=$('mini').width,scale=w/121
      const px=w/2+(cx-p.x)*scale,py=w/2+(cz-p.z)*scale
      ctx.fillStyle='#f0cf83';ctx.fillRect(px-3,py-3,6,6)
    }
    for (const a of [...civilians, ...foes, ...allies, ...peers.values(), guide, ...policeUnits()]) if (a) portrait(a)
  }
  function menu(index) {
    topic = index
    if (!panel.open) panel.showModal()
    $('tabs').replaceChildren()
    $('content').replaceChildren()
    $('title').textContent = tabs[topic] + '  •  ฿' + p.money
    const el = (tag, txt, node = $('content')) => {
      const ob = document.createElement(tag)
      ob.textContent = txt
      node.append(ob)
      return ob
    }
    tabs.forEach((label, i) => {
      const b = el('button', label, $('tabs'))
      b.onclick = () => menu(i)
      if (i === index) b.className = 'active'
    })
    const info = (text) => el('p', text)
    const row = (text, caption, fn) => {
      const r = el('div','')
      r.className='row'
      const icon=itemIcons[text]
      if(icon){
        const image=el('img','',r)
        image.src=icon
        image.alt=text
        image.className='item-icon'
        image.loading='lazy'
      }
      el('span',text,r)
      const b=el('button',caption,r)
      b.onclick = () => {
        const result = fn()
        equipWeapon()
        saveGame()
        if (panel.open) {
          menu(topic)
          if (typeof result === 'string') notice(result)
        }
      }
    }
    function purchase(name, cost, action) {
      row(name, '฿' + cost, () => {
        if (p.money < cost + (buy ? 100 : 0)) return 'เงินไม่พอ'
        p.money -= cost
        action()
        audio.tone(445, 0.16, 777)
        return 'สำเร็จ • เหลือ ฿' + p.money
      })
    }
    if (index === 0) {
      info(
        p.name +
          '  •  ' +
          db.schools[p.school] +
          '  •  LV ' +
          p.level +
          '  •  EXP ' +
          p.xp +
          '/' +
          p.level * 100,
      )
      info(`HP ${floor(p.hp)}/${p.maxHp}  •  เกราะ ${p.armor}  •  สตามินา ${floor(p.sp)}`)
      info(`ทักษะต่อสู้ LV ${p.combatLevel}/20 • EXP ${p.combatXp}/${combatXpNeeded(p.combatLevel) || 'MAX'}`)
      info(`อิ่ม ${floor(p.food)}  •  น้ำ ${floor(p.water)}  •  พักผ่อน ${floor(p.rest)}`)
      row('เสียงเมืองและเอฟเฟกต์', p.mute ? 'เปิด' : 'ปิด', () => {
        p.mute = !p.mute
      })
      row('เสื้อผ้า', ['ช็อปสถาบัน', 'แจ็กเก็ตดำ', 'เสื้อครีม', 'เสื้อแดง'][p.uniform], () => {
        p.uniform = (p.uniform + 1) % 4
        replaceAvatar()
        updateDisguise()
      })
      for (const [k, name] of [
        ['cap', 'หมวก'],
        ['bag', 'กระเป๋า'],
      ]) {
        if (p.items.includes(name))
          row(name, p[k] ? 'ถอด' : 'สวม', () => {
            p[k] = !p[k]
            replaceAvatar()
            updateDisguise()
          })
        else
          purchase(name, 90, () => {
            p.items.push(name)
            p[k] = true
            replaceAvatar()
          })
      }
      if (p.power < 4) purchase('คอมโบเตะต่อย ระดับ ' + (p.power + 1), 120 + p.power * 80, () => p.power++)
      row('บันทึกในเครื่องอัตโนมัติ', 'กลับหน้าแรก', () => {
        saveGame()
        location.reload()
      })
      info('ลากเพื่อหมุนกล้อง • แตะ ◉ สลับมุม • จอยซ้ายเดินหรือขับ • E ขึ้นลงรถและโต้ตอบ • F ก่อเหตุ')
    }
    if (index === 1) {
      const cn = el('canvas', '')
      cn.width = cn.height = 720
      cn.className = 'world-map-full'
      map(cn, true)
      cn.style.cursor = 'crosshair'
      cn.addEventListener('click', (event) => {
        if (wanted || quest || job || match) return notice('จบกิจกรรมก่อนเดินทาง')
        const rect = cn.getBoundingClientRect()
        const x = world.minX + ((event.clientX - rect.left) / rect.width) * (world.maxX - world.minX)
        const z = world.minZ + ((event.clientY - rect.top) / rect.height) * (world.maxZ - world.minZ)
        let nearest = 0, best = Infinity
        places.forEach(([sx, sz], i) => {
          const d = hypot(sx - x, sz - z)
          if (d < best) { best = d; nearest = i }
        })
        setWaypoint(...places[nearest],db.towns[nearest])
      })
      info('แผนที่ 80 × 80 • แตะเมืองเพื่อปักหมุด • ไม่มีการวาร์ป ผู้เล่นต้องเดินทางเอง')
      places.forEach(([x,z],i) =>
        row(db.towns[i]+' · เควส Lv.'+minLevel[i],'ปักหมุด',() => setWaypoint(x,z,db.towns[i])),
      )
    }
    if (index === 2) {
      info(timeString(p.minutes) + ' • เข้าเรียน 08.00–13.00 น. ทุกสถาบัน')
      info(courses.map((c, i) => c + ' ' + p.skills[i]).join(' / '))
      info(`ยิมฝึกต่อสู้ • LV ${p.combatLevel}/20 • EXP ${p.combatXp}/${combatXpNeeded(p.combatLevel) || 'MAX'} • ฝึกได้ชั่วโมงละครั้ง`)
      row(lesson(p.minutes) < 0 ? 'นอกเวลาเรียน' : courses[lesson(p.minutes)], 'เข้าเรียน', () => {
        if (!at(home(), 35) || ride) return 'ลงรถที่แคมปัสของตนเอง'
        return attend(p)
      })
      row('พักถึงคาบถัดไป', 'พัก', () => {
        if (match || quest || wanted || job || !at(home(), 35)) return 'พักได้ที่สถาบันเมื่อว่าง'
        const hour = floor(p.minutes / 60) % 24
        p.minutes = (floor(p.minutes / 60) + (hour >= 12 ? 32 - hour : hour < 8 ? 8 - hour : 1)) * 60
        p.rest = 100
      })
      row('สกูตเตอร์ ' + floor(p.wear) + '%', 'ซ่อม', () => {
        if (!p.skills[0]) return 'เรียนซ่อมรถก่อน'
        p.wear = 100
      })
      row('สภาพไอเทม ' + p.condition + '%', 'บำรุง', () => {
        if (!p.skills[1]) return 'เรียนซ่อมบำรุงก่อน'
        p.condition = 100
      })
      row('วัสดุ ' + p.resources + ' • ต้องใช้ 1 ชิ้น', 'สร้างเกราะ', () => {
        if (!p.skills[2] || !p.resources) return 'ใช้ทักษะ DIY และวัสดุจากงานเกษตรหรือตัดไม้'
        p.resources--
        p.armor = 50
      })
      row('อุปกรณ์ฝึกในเกม', 'ประดิษฐ์', () => {
        if (!p.skills[2] || !p.resources) return 'ต้องมี DIY และวัสดุ'
        p.resources--
        p.items.push('ไม้ฝึก')
      })
      row(story[p.school] + ' · 4 เวฟ + บอส', 'รับเควส', accept)
      info('คุยกับ NPC จุดสีทองเพื่อเริ่มต่อสู้ รับ EXP เงิน และตราสถาบัน')
    }
    if(index===3){
      if(job){
        info(job.name+' • '+(job.stage==='pickup'?'ไปรับของ':job.stage==='delivery'?'นำส่งออเดอร์':job.stage==='travel'?'เดินทางปลายทาง':'ทำงาน ณ สถานที่'))
        if(job.orders)info('งานส่งของ '+(job.orderIndex+1)+' / '+job.orders.length)
        row('งานปัจจุบัน','พักงาน',pauseJob)
      }
      if(p.savedJob&&!job)row(p.savedJob.name,'ทำงานต่อ',resumeJob)
      if(quest)row(quest.name+' • เวฟ '+quest.wave,'พักเควส',pauseQuest)
      if(p.savedQuest&&!quest)row(p.savedQuest.name+' • เวฟ '+p.savedQuest.wave,'ทำเควสต่อ',resumeQuest)
      jobs.forEach((j,i)=>row(j,i===6?'ดูเส้นทาง':'รับงาน',()=>startJob(i)))
      row('ร้านค้าและ NPC ใกล้ตัว','ปล้น',()=>{panel.close();crime()})
      info('งานทุกประเภทต้องเดินทางไปบอร์ดงานประจำเมืองก่อนรับงาน • GPS จะนำทางไปสถานที่จริง')
    }
    if (index === 4) {
      for (const [name, cost, attr] of foods)
        purchase(name, cost, () => {
          p[attr] = attr === 'hp' ? clamp(p.hp + 55, 0, p.maxHp || 220) : clamp(p[attr] + 55)
        })
      if (!p.garage)
        purchase('ซื้อรถส่วนตัว', 1500, () => {
          p.garage = true
          taxi.position.set(p.x + 3, 0, p.z)
        })
      if (!p.home) purchase('ห้องพัก', 900, () => (p.home = 1))
      if (p.home < 2) purchase('บ้าน', 3000, () => (p.home = 2))
      if (p.home)
        row(p.home === 1 ? 'ห้องพัก' : 'บ้าน', 'พักฟื้น', () => {
          p.rest = 100
          p.hp = p.maxHp || 220
        })
      if (p.home) purchase('ชุดตกแต่งห้อง ' + (p.decor + 1), 95, () => p.decor++)
      row('เรียกสกูตเตอร์', 'เรียกรถ', () => {
        if (!ride && !swim && !blocked(p.x - 1.5, p.z)) scooter.position.set(p.x - 1.5, 0, p.z)
        else return 'ต้องมีที่ว่างด้านซ้าย'
      })
      purchase('ปรับแต่งรถ ระดับ ' + (p.rideStyle + 1), 140, () => p.rideStyle++)
    }
    if (index === 5) {
      info('ช่องใช้งาน • ' + (p.gear || 'มือเปล่า') + '  /  แต่งไอเทม +' + p.finish)
      row('มือเปล่า', 'เลือก', () => {
        p.gear = ''
      })
      for (const name of new Set(p.items.filter((i) => [...shop, ...loot, 'ไม้ฝึก'].includes(i))))
        row(name, 'เลือก', () => {
          p.gear = name
        })
      if (p.gear) purchase('อัปเกรดไอเทม', 150, () => p.finish++)
      if (sale !== 'ไม้ฝึก' && p.items.includes('ไม้ฝึก'))
        row('ไม้ฝึก', 'ขาย ฿150', () => {
          p.items.splice(p.items.indexOf('ไม้ฝึก'), 1)
          if (p.gear === 'ไม้ฝึก') p.gear = ''
          p.money += 150
        })
      if (sale !== 'ภาพวาด' && p.items.includes('ภาพวาด'))
        row('ภาพวาด', 'ขาย ฿95', () => {
          p.items.splice(p.items.indexOf('ภาพวาด'), 1)
          p.money += 95
        })
      info('ร้านอุปกรณ์ในเกม • ไอเทมแบบค่าสถานะ')
      shop.forEach((name, i) => {
        if (!p.items.includes(name))
          purchase(name, 130 + 35 * i, () => {
            p.gear = name
            p.items.push(name)
          })
      })
    }
    if (index === 6) {
      const field = el('input', '')
      field.maxLength = 14
      field.placeholder = 'ตั้งชื่อแก๊งหรือกรอกชื่อเดียวกับเพื่อน'
      field.value = p.crew
      row('สังกัด ' + (p.crew || 'อิสระ'), 'เข้าร่วม', () => {
        p.crew = field.value.trim()
        flag = -1
      })
      row(db.towns[city()] + ' • ' + (p.land[city()] || 'พื้นที่ว่าง'), 'ยึดพื้นที่', () => {
        if (!p.crew) return 'สร้างแก๊งก่อน'
        const nearby = [...peers.values()].filter((a) => distance(a) < 30)
        if (
          1 + nearby.filter((a) => a.info.crew === p.crew).length <=
          nearby.filter((a) => a.info.crew && a.info.crew !== p.crew).length
        )
          return 'จำนวนสมาชิกฝ่ายเราไม่พอ'
        flag = city()
        p.land[flag] = p.crew
        setTimeout(() => (flag = -1), 3000)
      })
      info('ผู้เล่นใกล้ตัวภายใน 30 ม. นับเป็นกำลังของแก๊ง')
      row('ผู้เล่นออนไลน์ ' + peers.size, 'ดูรายชื่อ', () => {})
      for (const a of peers.values())
        info(a.name + ' • ' + db.schools[a.info.school] + ' • ' + Math.ceil(distance(a)) + ' ม.')
    }
    if (index === 7) {
      info('โลกอิสระเปิด PvP ต่างสถาบัน • โหมดทดลองใช้บอตเมื่อผู้เล่นไม่ครบ')
      modes.slice(1).forEach((m, i) => row(m, 'ลงสนาม', () => begin(i + 1)))
    }
    if (index === 8) {
      info('ตลาด P2P • ผู้เล่นที่เชื่อมต่อกัน • ราคาต่อชิ้น ฿100')
      if (!net) info('เปิดออนไลน์ที่หน้าแรกเพื่อแลกเปลี่ยนกับผู้อื่น')
      else {
        if (sale)
          row(sale, 'ยกเลิกขาย', () => {
            sale = ''
          })
        else
          for (const name of new Set(
            p.items.filter((n) => ['ไม้ฝึก', 'ตราสถาบัน', 'ภาพวาด', ...loot].includes(n)),
          ))
            row(name, 'ลงขาย', () => {
              sale = name
            })
        for (const [id, a] of peers)
          if (a.info.sale)
            row(a.name + ' · ' + a.info.sale, 'ซื้อ', () => {
              if (p.money < 100 || buy) return 'เงินไม่พอหรือกำลังรอรายการ'
              buy = id
              item = a.info.sale
              a.order = a.info.sale
              setTimeout(() => (buy = ''), 2500)
              return 'ส่งคำขอแล้ว'
            })
      }
    }
    if(index===9){
      info('BATTLE FIGHT • OFFICIAL SERVER SPAWN')
      info(db.towns[city()]+' • ศูนย์บริการผู้เล่น • ทีมงาน • โรงรถ • ประกาศ')
      const garage=view.nearby.find(o=>o.type==='spawn_garage'&&distance(o)<12)
      row('GARAGE • โรงรถประจำเมือง • '+(p.garage?'มีรถส่วนตัว':'ยังไม่มีรถส่วนตัว'),'เรียกรถ',()=>{
        if(!garage)return 'ต้องเดินเข้าไปยังจุด GARAGE ของ Official Spawn'
        if(!p.garage)return 'ซื้อรถส่วนตัวจากเมนูร้านค้าก่อน'
        if(ride)return 'ลงจากรถก่อนเรียกรถ'
        const point=safePedPosition(p.x+7,p.z+2,city()+17)
        taxi.position.set(point.x,0,point.z)
        taxi.rotation.y=angle
        notice('รถส่วนตัวพร้อมใช้งานที่โรงรถ')
      })
      row('ตู้กาชาปอง • แลกรางวัล 250 บาทในเกม','แลกรางวัล',()=>{
        if(!view.nearby.some(o=>o.type==='gacha_machine'&&distance(o)<5))return 'ต้องอยู่หน้าตู้กาชาปอง'
        if(p.money<250)return 'เงินในเกมไม่เพียงพอ'
        p.money-=250
        const prizes=['หมวก','กระเป๋า','ไม้หน้าสาม','ภาพวาด','ตราสถาบัน']
        const prize=prizes[Math.floor(Math.random()*prizes.length)]
        p.items.push(prize)
        notice('ได้รับรางวัล: '+prize)
      })
      row('ตู้แลกรางวัล • ใช้เงินในเกม 3,000 บาท','แลกรางวัลพิเศษ',()=>{
        if(!view.nearby.some(o=>o.type==='slot_machine'&&distance(o)<5))return 'ต้องอยู่หน้าตู้แลกรางวัล'
        if(p.money<3000)return 'เงินในเกมไม่เพียงพอ'
        p.money-=3000
        p.items.push('ตราสถาบัน','ภาพวาด')
        notice('แลกชุดรางวัลพิเศษสำเร็จ')
      })
      row('ประกาศและประชาสัมพันธ์เซิร์ฟเวอร์','ดูประกาศ',()=>{
        if(!view.nearby.some(o=>o.type==='advertising_board'&&distance(o)<9))return 'ไปที่ป้ายประชาสัมพันธ์ก่อน'
        return 'ประกาศกิจกรรม • ภารกิจประจำเมือง • ข่าวสาร Battle Fight'
      })
      row('ทีมงานดูแลเซิร์ฟเวอร์','ขอคำแนะนำ',()=>{
        if(!view.nearby.some(o=>o.type==='staff_kiosk'&&distance(o)<8))return 'ไปที่จุด STAFF เพื่อขอคำแนะนำ'
        return 'ยินดีต้อนรับสู่ Battle Fight • กด E เพื่อโต้ตอบ • ใช้แผนที่ปักหมุดแล้วเดินทางเอง'
      })
      row('จุดเติมเงินเซิร์ฟเวอร์','ข้อมูลเติมเงิน',()=>{
        if(!view.nearby.some(o=>o.type==='topup_counter'&&distance(o)<8))return 'ไปที่จุด TOP UP ก่อน'
        return 'จุดบริการเติมเงินพร้อมแล้ว • ระบบชำระเงินจริงยังไม่เชื่อมต่อ Payment Gateway'
      })
      info('ตู้รางวัลและการแลกเปลี่ยนในหน้านี้ใช้เงินภายในเกมเท่านั้น')
    }
    if(index===10){
      info('คลังอาวุธ 3D • เลือกซื้อและติดตั้งโมเดลอาวุธที่มือขวา')
      info('อาวุธที่ถืออยู่: '+(p.gear||'มือเปล่า'))
      row('เก็บอาวุธ','ถอด',()=>{p.gear='';equipWeapon()})
      for(const [name,cost] of shop.map((n,i)=>[n,180+i*65])){
        if(p.items.includes(name)){
          row(name+(p.gear===name?' • กำลังถือ':''),'ถือ',()=>{p.gear=name;equipWeapon()})
        }else{
          purchase(name,cost,()=>{
            p.items.push(name)
            p.gear=name
            equipWeapon()
          })
        }
      }
      info('อาวุธจะแสดงเป็นโมเดล 3D เมื่อติดตั้ง • กด L หรือปุ่มยิงเพื่อใช้งาน')
    }
    if(index===11){
      info('BATTLE FIGHT • PREMIUM COLLECTION')
      info('ตัวอย่างชุดท่าต่อสู้และไอเทมพิเศษ • ปัจจุบันเป็นภาพตัวอย่าง ยังไม่เปิดชำระเงินจริง')
      const premium=[
        ['กล่องทองแห่งแชมป์','./items/crate-premium.svg','สุ่มไอเทมตกแต่งและของสะสม'],
        ['ท่าต่อสู้ PREMIUM COMBO','./items/premium-combo.svg','ท่าคอมโบพิเศษและเอฟเฟกต์ภาพ'],
        ['AURA BREAKDANCE','./items/premium-aura.svg','เอฟเฟกต์ออร่ารอบตัวละคร']
      ]
      premium.forEach(([name,image,description])=>{
        const card=el('div','')
        card.className='premium-card'
        const art=el('img','',card);art.src=image;art.alt=name;art.loading='lazy'
        const details=el('div','',card);details.className='premium-details'
        el('strong',name,details)
        el('small',description,details)
        const badge=el('span','PREMIUM PREVIEW',card);badge.className='premium-badge'
      })
      info('ระบบซื้อ Premium และรับสิทธิ์ถาวรจะเปิดเมื่อเชื่อมต่อระบบบัญชีและ Payment Gateway ฝั่งเซิร์ฟเวอร์')
    }
    if (match || job || quest) row('กิจกรรมปัจจุบัน', 'ยกเลิก', cancel)
  }
  window.addEventListener('pagehide', saveGame)
  return {
    shoot,
    toggleAim,
    toggleSlow,
    grapple,
    bboySpecial,
    tick(dt) {
      const pause=panel.open&&!net
      if(pause){audio.update(p.mute,0,false,false);return}
      t+=dt
      p.minutes+=dt*2
      if(slowMode){
        focus=Math.max(0,focus-dt*33)
        if(focus===0){slowMode=false;notice('FOCUS หมดแล้ว')}
      }else focus=Math.min(100,focus+dt*13)
      const simDt=slowMode?dt*.34:dt
      if(p.hp<=Math.max(30,(p.maxHp||220)*.18)&&p.sp>=18&&t>=autoHealAt){
        p.sp-=18
        p.hp=clamp(p.hp+Math.round((p.maxHp||220)*.28),0,p.maxHp||220)
        autoHealAt=t+48
        audio.tone(360,.2,760,.25)
        notice('AUTO HEAL • ฟื้นฟู HP อัตโนมัติ')
      }
      if(grappleTarget&&t<combatStyleUntil){
        grappleTarget.root.position.y=.45+Math.sin((combatStyleUntil-t)*Math.PI)*1.1
        grappleTarget.root.rotation.x=-.9
      }else if(grappleTarget){
        grappleTarget.root.position.y=0
        grappleTarget.root.rotation.x=0
        grappleTarget=null
      }
      view.stream(p.x,p.z)
      if(waypoint&&hypot(waypoint.x-p.x,waypoint.z-p.z)<14){
        const reached=waypoint.name
        waypoint=null
        notice('ถึงจุดหมายแล้ว • '+reached)
      }
      motion(simDt)
      updateAI(simDt)
      progress(simDt)
      if (net && t - lastNet > 0.095) {
        lastNet = t
        net.send(netState())
      }
      if (t - lastSave > 5) {
        lastSave = t
        saveGame()
      }
      view.render(p.x, p.z, (p.minutes / 60) % 24, t)
      if (t - lastUI > 0.083) {
        lastUI = t
        updateUI()
      }
    },
  }
}
