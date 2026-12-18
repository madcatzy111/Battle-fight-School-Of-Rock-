import { cityEditor } from './editor.js'
import { readWorldGrid, zoneAt, insideWorld, roadCenterAt } from './worldGrid.js'
import { roles, promote, recovery, saveCharacter, gameControl, inventoryControl } from './account.js'
import { spaces } from './visits.js'
import {
  isMarine,
  isSea,
  capacity,
  ocean,
  gateAt,
  cars,
  isBike,
  exclusive,
  tokens,
  catalog,
  isRanged,
  equipment,
  slots,
  prop,
  acquire,
  region,
  contacts,
  migrate,
  trainCost,
  practise,
  frenzy,
  hitPower,
  edge,
  refill,
} from './islands.js'
import { Vector3 } from 'three'
import { uniforms, pose } from './view.js'
import { bind } from './controls.js'
import { lobby } from './net.js'
import { sound } from './sound.js'
import {
  createSocialState, startNpcConversation, dialogueChoices, chooseDialogue,
  relationshipTier, availableTopics, requestNpcPhoneCall,
} from './npc-social.js'
import { advanceCombo, comboDamage, criticalDamage, isCriticalCombo, specialMove, WEAPON_PROFILES, ENEMY_ARCHETYPES } from './combat.js'
import { CAREER_JOBS, CAREER_BY_ID, careerCategoryLabel, careerPayout } from './careers.js'
import { MONSTER_STAGES, MONSTER_ENEMY_TYPES, getMonsterStage } from './monster-quests.js'
import { RESOURCE_LABELS, canInteractWithResource, resourceDistance } from './resources.js'
import { allyCombatProfile, allyCanAttack, allyCanHeal, allyRecoveryHp, ALLY_RECOVERY_SECONDS, ALLY_ASSIST_COOLDOWN_SECONDS } from './ally-combat.js'
import {
  attend,
  canDuel,
  clamp,
  courses,
  foods,
  gain,
  initial,
  jobs,
  lesson,
  loot,
  shop,
  story,
} from './rules.js'

const { PI, sin, cos, hypot, atan2, floor, abs } = Math
const timeString = (m) =>
  [floor(m / 60) % 24, floor(m) % 60].map((n) => String(n).padStart(2, '0')).join(':')
const modes = ['โลกอิสระ', 'Battle Royale', '4 vs 4', 'แข่งรถ']
const rivals = ['นักเลงข้างถนน', 'เด็กแว้น', 'แก๊งขาสั้น', 'แก๊งมาเฟีย', 'หัวหน้าแก๊ง']
const tabs = [
  'ตัวละคร',
  'แผนที่',
  'โรงเรียน',
  'งาน RP',
  'ร้านค้า',
  'อุปกรณ์',
  'แก๊ง',
  'แข่งขัน',
  'ตลาด',
  'พิเศษ',
  'บริการ',
  'รถไฟ',
  'ผู้ดูแล',
  'กระเป๋า/คราฟต์',
]
export function play({ db, view, player, scooter, taxi, train, $, key, save, profile, account, online, sessionId }) {
  const p = migrate(Object.assign(initial(profile), save, profile)),
    panel = $('panel'),
    audio = sound()
  p.npcRelationships ||= {}
  p.monsterProgress ||= { completed: [], unlockedStage: 1 }
  p.monsterProgress.completed ||= []
  p.monsterProgress.unlockedStage = Math.max(1, Math.min(8, Number(p.monsterProgress.unlockedStage) || 1))
  const peers = new Map(),
    cam = view.camera,
    scene = view.scene
  const hairTones = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
  const places = db.sites,
    home = () => db.spawns[Math.min(p.lastTown, p.open)][p.spawn || 0],
    v = new Vector3(),
    cameraTarget = new Vector3(),
    cameraLook = new Vector3()
  const distance = (o) => hypot(p.x - o.x, p.z - o.z)
  let theta = 1.248,
    tilt = 0.23,
    zoom = 7.1,
    cameraMode = 0,
    lastMoveName = '',
    lastMoveRank = 'D',
    specialUntil = 0,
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
    didKick = false
  let t = 0,
    lastHit = -10,
    lastSave = 0,
    lastUI = -1,
    lastNet = -1,
    noticeTimer,
    foes = [],
    civilians = [],
    combatCompanions = [],
    drops = [],
    quest,
    monsterQuest,
    job,
    match
  let wanted = 0,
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
  const net = online ? lobby(receive, notice, () => ({ x: p.x, z: p.z })) : null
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
  let cloudSaveWarning = false
  const saveGame = () => {
    try {
      const snapshot = JSON.parse(
        JSON.stringify(rooms.returnPoint ? { ...p, x: rooms.returnPoint[0], z: rooms.returnPoint[1] } : p),
      )
      localStorage.setItem(key, JSON.stringify(snapshot))
      if (account?.id) {
        saveCharacter(account, snapshot, db.schools)
          .then(() => {
            cloudSaveWarning = false
          })
          .catch((error) => {
            console.warn('Supabase character save failed:', error)
            if (!cloudSaveWarning) {
              cloudSaveWarning = true
              notice('บันทึกในเครื่องแล้ว • ซิงก์ออนไลน์ไม่สำเร็จ')
            }
          })
      }
    } catch {
      notice('บันทึกไม่ได้ โปรดตรวจพื้นที่จัดเก็บ')
    }
  }
  if (account?.characterId) {
    gameControl({ action: 'npc_social_list', character_id: account.characterId })
      .then((result) => {
        for (const state of result.relationships || []) {
          if (state?.npcId) p.npcRelationships[state.npcId] = createSocialState(state)
        }
      })
      .catch((error) => console.warn('NPC relationship sync unavailable:', error))
  }
  const world = readWorldGrid(db)
  const city = () => db.zones[zoneAt(world, p.x, p.z).index][3]
  const safe = (o = p) =>
    !mode && db.spawns.some((row) => row.some(([x, z]) => hypot(x - o.x, z - o.z) < 8))
  const jailed = () => p.jail > Date.now()
  let wheelieUntil = 0,
    toll = null,
    weatherChange = 90,
    attraction = null
  let chatId = 0,
    chatText = '',
    typedAt = -20
  function line(name, message, tag = '') {
    const log = $('log'),
      node = document.createElement('p')
    node.textContent = (tag ? '[' + tag + '] ' : '') + name + ' · ' + message
    log.append(node)
    if (log.children.length > 70) log.firstChild.remove()
    log.scrollTop = log.scrollHeight
  }
  function chat() {
    if (!$('chat').open) $('chat').showModal()
    $('say').focus()
  }
  line('Riverside', net ? 'ห้องสาธารณะ • ระวังข้อมูลส่วนตัว' : 'แชททดสอบในเครื่อง')
  $('talk').onsubmit = (e) => {
    e.preventDefault()
    const msg = $('say').value.trim().slice(0, 120)
    if (!msg) return
    chatText = msg
    typedAt = t
    chatId = Date.now()
    line(p.name, msg, admin ? account.role : net?.role || p.vip)
    $('say').value = ''
  }
  function shoot() {
    if (!isRanged(p.gear)) return notice('กด Q เลือกไอเทมพลังงานก่อน')
    strike(false)
  }

  const at = (site, r) => hypot(site[0] - p.x, site[1] - p.z) < r
  function collect(xp, cash) {
    const before = p.level
    gain(p, xp, cash)
    audio.tone(360, 0.25, 880)
    notice(`${p.level > before ? 'เลเวลอัป!  ' : ''}+${xp} EXP  •  +฿${cash}`)
    saveGame()
  }
  const resourceVisuals = new Map()
  function applyResourceRespawn(node) {
    const respawnAt = node.respawn_at ? Date.parse(node.respawn_at) : 0
    const waitMs = Number.isFinite(respawnAt) ? Math.max(0, respawnAt - Date.now()) : 0
    node.mesh.visible = waitMs <= 0
    if (waitMs > 0) {
      const expectedRespawnAt = node.respawn_at
      window.setTimeout(() => {
        const current = resourceVisuals.get(node.node_id)
        if (current === node && current.respawn_at === expectedRespawnAt) current.mesh.visible = true
      }, Math.min(waitMs + 30, 2147483647))
    }
  }
  function addResourceNode(node) {
    const existing = resourceVisuals.get(node.node_id)
    if (existing) {
      Object.assign(existing, node)
      applyResourceRespawn(existing)
      return existing
    }
    const mesh = view.mesh(node.resource_type === 'tree' ? 'tree' : 'drop')
    mesh.position.set(Number(node.x), 0.02, Number(node.z))
    if (node.resource_type !== 'tree') mesh.scale.setScalar(node.resource_type === 'ore' ? 1.8 : 1.15)
    scene.add(mesh)
    const visual = { ...node, mesh }
    resourceVisuals.set(node.node_id, visual)
    applyResourceRespawn(visual)
    return visual
  }
  async function loadResourceNodes() {
    if (!account?.characterId) return
    try {
      const result = await inventoryControl({ action: 'resource_list', character_id: account.characterId })
      for (const node of result.nodes || []) addResourceNode(node)
    } catch (error) {
      console.warn('[BATTLE FIGHT] resource nodes unavailable:', error)
    }
  }
  void loadResourceNodes()
  const addModel = (k) => {
    const ob = view.mesh(k)
    scene.add(ob)
    return ob
  }
  let carriedLog = null
  let carryOwner = null
  function carryWood(enabled) {
    if (!enabled) {
      carriedLog?.removeFromParent()
      carriedLog = null
      carryOwner = null
      return
    }
    if (carriedLog && carryOwner === player) return
    carriedLog?.removeFromParent()
    carriedLog = view.mesh('wood_log')
    carriedLog.position.set(0, -0.13, 0.39)
    carriedLog.rotation.set(0, 0, PI / 2)
    carriedLog.scale.setScalar(0.9)
    player.bones.trunk.add(carriedLog)
    carryOwner = player
  }
  let ring = addModel('drop'),
    traffic = addModel('taxi')
  ring.visible = false
  function actor(name, color, x, z, kind, hp = 100, look) {
    const variant = kind === 'peer' ? look.hair : name.charCodeAt(name.length - 1) % 5
    const wardrobes = {
      npc: [
        { shirt: '#24608a', denim: '#27374c', lining: '#d8e0e5' },
        { shirt: '#8b4638', denim: '#323c49', lining: '#e6d2b3' },
        { shirt: '#49745c', denim: '#364b50', lining: '#d5c7a6' },
        { shirt: '#b38a42', denim: '#293b57', lining: '#f0dfc1' },
        { shirt: '#72528d', denim: '#273243', lining: '#d8d6df' },
      ],
      enemy: [
        { shirt: '#9d3437', denim: '#202633', lining: '#3f2429' },
        { shirt: '#354d72', denim: '#242c3a', lining: '#b69b83' },
        { shirt: '#41634d', denim: '#242a34', lining: '#ad9c7c' },
        { shirt: '#543d5c', denim: '#1f2631', lining: '#a88c7c' },
      ],
      police: [{ shirt: '#1e385a', denim: '#17283e', lining: '#d8e2e8' }],
      guide: [{ shirt: color, denim: '#27374c', lining: '#e5ddc5' }],
    }
    const wardrobe = (wardrobes[kind] || [{ shirt: color, denim: '#27374c', lining: '#102946' }])[
      variant % (wardrobes[kind] || [{}]).length
    ]
    const actorLook = look || {
      skin: variant % 5,
      face: variant % 3,
      style: name.includes('มุก') ? 1 : variant % 3,
      shoe: variant % 4,
      palette: wardrobe,
      glasses: kind === 'npc' && variant === 3,
      watch: kind === 'npc' && variant === 1,
      chain: kind === 'enemy' && variant % 2 === 0,
    }
    const av = view.human(color, hairTones[variant], actorLook),
      tag = document.createElement('span')
    av.root.scale.multiplyScalar(kind === 'guide' ? 1.07 : kind === 'npc' ? 0.91 + variant * 0.036 : 1)
    av.bag.visible = (kind === 'npc' && variant % 2 === 0) || (kind === 'enemy' && variant % 3 === 1)
    av.root.position.set(x, 0, z)
    av.root.rotation.y = PI
    av.cap.visible = kind === 'guide' || kind === 'police' || (kind === 'npc' && variant === 2)
    $('targets').append(tag)
    tag.style.setProperty('--c', color)
    return { ...av, name, kind, x, z, tag, hp, max: hp, hit: -10, spawnX: x, spawnZ: z }
  }
  function erase(a) {
    if (!a) return
    a.root.removeFromParent()
    a.tag.remove()
    a.glow.dispose()
    if (a.car) scene.remove(a.car)
  }
  function clear(a) {
    a.forEach(erase)
    a.length = 0
  }
  function drawPortrait() {
    const canvas = $('portrait')
    if (!canvas) return
    const c = canvas.getContext('2d')
    const w = canvas.width,
      h = canvas.height
    c.clearRect(0, 0, w, h)
    const bg = c.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#30465b')
    bg.addColorStop(1, '#0c1928')
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#263847'
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.98, w * 0.48, h * 0.35, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#d69b72'
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.49, w * 0.25, h * 0.3, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = hairTones[p.hair % hairTones.length]
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.34, w * 0.27, h * 0.22, 0, Math.PI, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.moveTo(w * 0.23, h * 0.36)
    c.quadraticCurveTo(w * 0.18, h * 0.12, w * 0.47, h * 0.16)
    c.quadraticCurveTo(w * 0.74, h * 0.12, w * 0.78, h * 0.37)
    c.quadraticCurveTo(w * 0.58, h * 0.27, w * 0.43, h * 0.32)
    c.quadraticCurveTo(w * 0.32, h * 0.45, w * 0.23, h * 0.36)
    c.fill()
    c.fillStyle = '#352b2b'
    for (const x of [0.41, 0.59]) {
      c.beginPath()
      c.ellipse(w * x, h * 0.49, 2.6, 3.5, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#6b3c37'
    c.lineWidth = 2
    c.beginPath()
    c.arc(w * 0.5, h * 0.59, 5, 0.1, Math.PI - 0.1)
    c.stroke()
    if (p.cap) {
      c.fillStyle = '#e8b43b'
      c.beginPath()
      c.ellipse(w * 0.5, h * 0.28, w * 0.32, 5, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#ffd777'
    c.lineWidth = 2
    c.strokeRect(1, 1, w - 2, h - 2)
  }
  function replaceAvatar() {
    drawPortrait()
    scene.remove(player.root)
    player.glow.dispose()
    player = view.human(
      p.uniform ? ['', '#17202a', '#ffe5b5', '#ae404a'][p.uniform] : uniforms[p.school],
      hairTones[p.hair],
      p,
    )
    player.cap.visible = p.cap
    player.bag.visible = p.bag
  }
  const rooms = spaces({ view, db, p, train, notice, getPlayer: () => player, menu, saveGame })
  const admin = account && ['Admin', 'Owner'].includes(account.role) && !online
  const seenAnnouncements = new Set()
  let commandPollBusy = false
  async function pollAdminCommands() {
    if (!account?.id || !sessionId || commandPollBusy) return
    commandPollBusy = true
    try {
      const result = await gameControl({ action: 'poll_commands', session_id: sessionId })
      for (const announcement of result.announcements || []) {
        if (seenAnnouncements.has(announcement.id)) continue
        seenAnnouncements.add(announcement.id)
        line('ประกาศ', announcement.message, announcement.channel === 'global' ? 'ทั่วเซิร์ฟเวอร์' : 'ระบบ')
        notice('ประกาศจากทีมงาน: ' + announcement.message)
      }
      for (const command of result.commands || []) {
        let status = 'completed'
        let response = { ok: true }
        try {
          const payload = command.payload || {}
          if (command.action === 'kick') {
            notice(payload.reason || 'ผู้ดูแลตัดการเชื่อมต่อ')
            setTimeout(() => location.reload(), 1200)
          } else if (command.action === 'warn') {
            line('ผู้ดูแล', payload.message || 'กรุณาปฏิบัติตามกติกา', 'คำเตือน')
            notice('คำเตือนจากทีมงาน: ' + (payload.message || 'กรุณาปฏิบัติตามกติกา'))
          } else if (command.action === 'teleport') {
            p.x = Number(payload.x) || 0
            p.z = Number(payload.z) || 0
            player.root.position.set(p.x, 0, p.z)
            view.stream(p.x, p.z, true)
            notice('ผู้ดูแล Teleport คุณไปยัง ' + (payload.district || 'ตำแหน่งใหม่'))
          } else if (command.action === 'stats_refresh') {
            if (Number.isFinite(Number(payload.money))) p.money = Number(payload.money)
            if (Number.isFinite(Number(payload.credits))) p.credits = Number(payload.credits)
            if (Number.isFinite(Number(payload.level))) p.level = Number(payload.level)
            if (Number.isFinite(Number(payload.xp))) p.xp = Number(payload.xp)
            saveGame()
            notice('ข้อมูลเงินและตัวละครได้รับการอัปเดต')
          } else if (command.action === 'inventory_refresh') {
            const aliases = {
              weapon_pistol: 'Colt', weapon_revolver: 'ลูกโม่', weapon_rifle: 'M4A1',
              weapon_shotgun: 'Shotgun', weapon_smg: 'Uzi', weapon_rpg: 'RPG',
              weapon_minigun: 'Minigun', weapon_sniper: 'Sniper', weapon_bat: 'ไม้เบสบอล',
              weapon_grenade: 'ระเบิด', weapon_molotov: 'ระเบิดขวด', weapon_knuckles: 'สนับมือ',
              weapon_crystal: 'ผลึกแสง', weapon_knife: 'มีดพลังงาน',
              weapon_energy_blade: 'ดาบอรุณ', school_bus: 'school_bus', police_bike: 'police_bike',
            }
            const sku = String(payload.sku || '')
            const itemName = aliases[sku] || sku
            if (payload.item_type === 'vehicle' && Object.hasOwn(cars, sku)) {
              if (!p.owned.includes(sku)) p.owned.push(sku)
            } else if (itemName) {
              const existing = p.items.filter((item) => item === itemName).length
              for (let i = existing; i < Math.min(100, Number(payload.quantity) || 1); i++) p.items.push(itemName)
            }
            saveGame()
            notice('ได้รับไอเทมจากผู้ดูแล: ' + itemName)
          } else {
            status = 'failed'
            response = { error: 'ไม่รองรับคำสั่งนี้ในไคลเอนต์เกม' }
          }
        } catch (error) {
          status = 'failed'
          response = { error: error?.message || 'command failed' }
        }
        await gameControl({ action: 'ack_command', command_id: command.id, status, result: response }).catch(() => {})
      }
    } catch (error) {
      console.warn('Admin command poll failed:', error)
    } finally {
      commandPollBusy = false
    }
  }
  const adminPollTimer = sessionId ? setInterval(pollAdminCommands, 2500) : null
  if (sessionId) {
    pollAdminCommands()
    window.addEventListener('pagehide', () => adminPollTimer && clearInterval(adminPollTimer), { once: true })
  }
  const editor = cityEditor(view, p, notice, admin)
  const guides = [],
    guards = [],
    barriers = [],
    memory = [0, 0, 0]
  let schoolPatrol,
    grip = 0,
    immune = 12,
    waypoint,
    service,
    hand,
    held,
    covering = false,
    fury = 0,
    until = 0,
    combo = 0,
    comboTime = -50,
    style = 0,
    pursuit = 0,
    lastReport = 0,
    arrest = 0,
    trafficKey = 'pickup',
    nextCar = 0,
    repair = 0,
    cooldown = 0,
    carKey = 'taxi',
    bikeKey = 'scooter',
    stolenKey = '',
    carReady = false
  const pulse = addModel('pulse'),
    mist = addModel('mist')
  pulse.visible = mist.visible = false
  const fleet = Object.keys(cars).filter((k) => !exclusive.includes(k) && !isMarine(k))
  const current = () => (ride === 1 ? bikeKey : ride === 2 ? carKey : p.vehicle)
  const state = (id = current()) => (p.garageState[id] ??= { hp: 100, fuel: 100, fault: false })
  const coord = (o) => [Math.round(o.x * 10), Math.round(o.z * 10)].join(',')
  const school = () => db.courses[p.school]
  function equip() {
    if (held === p.gear && (!hand || hand.parent === player.bones.wristR)) return
    hand?.removeFromParent()
    held = p.gear
    hand = null
    if (held) {
      hand = view.mesh(prop(held))
      player.bones.wristR.add(hand)
      hand.position.set(0, -0.27, 0.04)
    }
  }
  function displayVehicle(k, x, z) {
    const bike = isBike(k),
      o = addModel(k)
    scene.remove(bike ? scooter : taxi)
    if (bike) (scooter = o), (bikeKey = k)
    else (taxi = o), (carKey = k), (carReady = true)
    o.position.set(x, isMarine(k) ? -0.65 : 0, z)
    o.rotation.y = PI
    p.vehicle = k
    return o
  }
  function callCar(k) {
    if (ride || rooms.active || (swim && !isMarine(k)) || match || repair || wanted || jailed())
      return 'ออกมาที่ถนนแล้วลงรถก่อน'
    const spot = [
      [-2, 0],
      [2, 0],
      [0, 3],
      [0, -3],
    ].find(([x, z]) => !blocked(p.x + x, p.z + z) && water(p.x + x, p.z + z) === isMarine(k))
    if (!spot) return 'ต้องการพื้นที่เพิ่ม'
    stolenKey = ''
    displayVehicle(k, p.x + spot[0], p.z + spot[1])
    panel.close()
    notice(cars[k][0] + ' • E ขึ้นรถ')
  }
  function refreshGuides() {
    clear(guides)
    for (const q of contacts(p, db, city())) {
      const a = actor(q.id + ' • ' + q.name + (q.done ? ' ✓' : ''), '#f5b643', q.x, q.z, 'guide')
      a.q = q
      guides.push(a)
    }
  }
  function safePedPosition(o) {
    // Prefer Thai-style sidewalks and keep pedestrians off the centre of roads.
    const offsets = [
      [0, 0], [0, 8], [0, -8], [8, 0], [-8, 0],
      [0, 11], [0, -11], [11, 0], [-11, 0],
      [7.5, 7.5], [-7.5, 7.5], [7.5, -7.5], [-7.5, -7.5],
    ]
    const originX = o.x,
      originZ = o.z
    for (const [dx, dz] of offsets) {
      const x = originX + dx,
        z = originZ + dz,
        onRoad =
          abs(x - roadCenterAt(world, x, 'x')) < 7.4 ||
          abs(z - roadCenterAt(world, z, 'z')) < 7.4
      if (!onRoad && !blocked(x, z) && !water(x, z)) {
        o.x = x
        o.z = z
        o.root.position.set(x, 0, z)
        return true
      }
    }
    return false
  }
  function populate() {
    station = [p.x, p.z]
    refreshGuides()
    clear(foes)
    clear(civilians)
    erase(schoolPatrol)
    schoolPatrol = null
    grip = 0
    for (const o of drops) scene.remove(o.mesh)
    drops = []
    if (isSea(region(db, p.x, p.z)[0])) return
    const x = roadCenterAt(world, p.x + 32) - 32 + 12,
      z = p.z,
      i = city()
    for (let j = 0; j < 5; j++) {
      const n = actor(
        ['พลอย', 'อ้น', 'เจ', 'มิน', 'ตาล'][j],
        ['#38888a', '#c75a40', '#a97a58', '#b8689a', '#5666b0'][j],
        x + (j % 2 ? 2.6 : -2.9),
        z + [4, -8, -11, 19, -21][j],
        'npc',
        120,
      )
      if (!safePedPosition(n)) {
        erase(n)
        continue
      }
      n.phase = j
      n.flee = 0
      n.socialSlot = j
      n.socialId = 'npc_' + i + '_' + j
      n.socialKind = j < 2 ? 'classmate' : 'citizen'
      n.school = p.school
      civilians.push(n)
    }
    for (let j = 0; j < 4; j++) {
      const group = (i + j + Math.abs(floor(z / 55))) % 6,
        lv = i + 1 + (group % 3)
      const a = actor(
        [rivals[0], rivals[1], rivals[2], rivals[3], 'ไบค์เกอร์', 'แก๊งท่าเรือ'][group],
        ['#83303b', '#3b466b', '#356846', '#272531', '#613427', '#724da0'][group],
        x + (j % 2) * 3 - 2,
        z + (j % 2 ? 1 : -1) * (14 + j * 5),
        'enemy',
        115 + lv * 18,
      )
      if (!safePedPosition(a)) {
        erase(a)
        continue
      }
      a.level = lv
      a.name += ' Lv.' + lv
      foes.push(a)
    }
    for (const [i, name] of loot.entries()) {
      const mesh = addModel(prop(name)),
        o = { x: x + 3, z: z - 7 - i * 3, name, mesh }
      mesh.position.set(o.x, 0.39, o.z)
      drops.push(o)
    }
  }
  function patrolCars(dt) {
    if (t >= nextCar || abs(traffic.position.z - p.z) > 68) {
      scene.remove(traffic)
      trafficKey = fleet[floor(Math.random() * fleet.length)]
      traffic = addModel(trafficKey)
      traffic.position.set(roadCenterAt(world, p.x + 32) - 32 + 2.48, 0, p.z - 31)
      nextCar = t + 24
    }
    traffic.visible =
      !water(traffic.position.x, traffic.position.z) && !blocked(traffic.position.x, traffic.position.z)
    traffic.position.z += dt * 3.5
  }
  function vehicles(dt) {
    patrolCars(dt)
    const stop = view.nearby.find((a) => a.type === 'station')
    train.visible = !!stop
    if (stop) train.position.set(stop.x + 4, 7.83, stop.z - 23.8 + Math.max(0, (t % 19) - 10) * 6)
    if (repair && t >= repair) {
      repair = 0
      fix()
      notice('ซ่อมรถเสร็จแล้ว')
    }
  }
  function fix() {
    Object.assign(state(), { hp: 100, fault: false })
    repair = 0
  }
  function steal(o, k, parked = false) {
    if (match || repair) return
    const { x, z } = o.position
    displayVehicle(k, x, z).rotation.y = parked ? PI : 0
    stolenKey = k
    if (!parked) nextCar = 0
    drive(isBike(k) ? 1 : 2)
    alertPolice('NPC แจ้งรถหาย')
  }
  function wheel() {
    const el = $('radial')
    el.replaceChildren()
    const list = ['', ...equipment(p)]
    for (const [j, name] of list.entries()) {
      const btn = document.createElement('button'),
        a = (2 * PI * j) / list.length
      btn.style.left = 50 + sin(a) * 39 + '%'
      btn.style.top = 50 - cos(a) * 39 + '%'
      btn.textContent = name || 'มือเปล่า'
      btn.classList.toggle('chosen', p.gear === name)
      btn.onclick = () => {
        p.gear = name
        equip()
        saveGame()
        $('wheel').close()
      }
      el.append(btn)
    }
    $('wheel').showModal()
  }
  function cover() {
    if (covering) {
      covering = false
      return
    }
    if (ride || rooms.active || swim) return
    covering =
      view.blockers.some(([a, b, w, h]) => abs(a - p.x) < w + 1.55 && abs(b - p.z) < h + 1.55) ||
      distance(scooter.position) < 2 ||
      distance(taxi.position) < 3
    notice(covering ? 'เข้าที่กำบัง • เคลื่อนที่เพื่อออก' : 'เข้าใกล้ขอบอาคารหรือรถ')
  }
  function rage() {
    if (fury < 100 || until > t) return notice('สะสมพลังจากคอมโบให้เต็มก่อน')
    fury = 0
    until = t + frenzy(p)
    notice('ปลดพลัง • ฟื้นสตามินา ' + frenzy(p) + ' วิ')
  }
  replaceAvatar()

  function travel(x, z) {
    p.x = x
    p.z = z
    immune = t + 12
    nextCar = 0
    swim = false
    view.stream(x, z, true)
    ride = 0
    velocity = jumpY = vy = 0
    scooter.position.set(x - 1.31, 0, z + 1.7)
    scooter.rotation.y = PI - 0.25
    taxi.position.set(x - 9.4, 0, z + 4.7)
    carReady = p.owned.includes('taxi')
    stolenKey = ''
    bikeKey = 'scooter'
    carKey = 'taxi'
    p.vehicle = 'scooter'
    scooter.visible = taxi.visible = true
    if (scooter.geometry !== view.mesh('scooter').geometry) {
      scene.remove(scooter)
      scooter = addModel('scooter')
      scooter.position.set(x - 1.31, 0, z + 1.7)
    }
    if (taxi.geometry !== view.mesh('taxi').geometry) {
      scene.remove(taxi)
      taxi = addModel('taxi')
      taxi.position.set(x - 9.4, 0, z + 4.7)
    }
    taxi.rotation.y = PI
    theta = 1.248
    angle = targetAngle = PI + theta
    populate()
    saveGame()
  }
  travel(...(Number.isFinite(p.x) && Number.isFinite(p.z) ? [p.x, p.z] : home()))
  const lookKeys = ['skin', 'face', 'style', 'shoe', 'glasses', 'studs', 'chain', 'watch']
  const netState = () => ({
    x: p.x,
    z: p.z,
    hp: p.hp,
    chatId,
    text: t - typedAt < 6 ? chatText : '',
    vip: p.vip,
    angle,
    school: p.school,
    name: p.name,
    crew: p.crew,
    mode,
    team,
    cap: p.cap,
    bag: p.bag,
    ride,
    model: current(),
    indoor: rooms.active,
    ranged: isRanged(p.gear) && !didKick,
    held: equipment(p).includes(p.gear) ? p.gear : '',
    outfit: p.uniform,
    hair: p.hair,
    headset: !!p.headset,
    look: lookKeys.map((k) => Number(p[k]) || 0),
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
    if (id === '__self__') {
      if (!m) return
      const correction = Math.hypot((Number(m.x) || 0) - p.x, (Number(m.z) || 0) - p.z)
      if (correction > 2.5) {
        p.x = m.x
        p.z = m.z
      } else {
        p.x += ((Number(m.x) || 0) - p.x) * 0.24
        p.z += ((Number(m.z) || 0) - p.z) * 0.24
      }
      p.hp = Math.max(0, Math.min(p.maxHp || 220, Number(m.hp) || 0))
      return
    }
    if (!m) {
      const departed = peers.get(id)
      if (departed) erase(departed)
      peers.delete(id)
      return
    }
    let a = peers.get(id)
    if (a && a.signature !== [...m.look, m.outfit, m.hair, m.headset].join()) {
      erase(a)
      a = null
    }
    if (!a) {
      a = actor(
        m.name,
        m.outfit ? ['', '#17202a', '#ffe5b5', '#ae404a'][m.outfit] : uniforms[m.school],
        m.x,
        m.z,
        'peer',
        100,
        { ...Object.fromEntries(lookKeys.map((k, i) => [k, m.look[i]])), hair: m.hair, headset: m.headset },
      )
      a.signature = [...m.look, m.outfit, m.hair, m.headset].join()
      peers.set(id, a)
      notice(m.name + ' เข้าร่วมเมือง')
    }
    if (a.held !== m.held) {
      a.hand?.removeFromParent()
      a.held = m.held
      if ([...catalog, ...loot].includes(m.held)) {
        a.hand = view.mesh(prop(m.held))
        a.hand.position.set(0, -0.27, 0.04)
        a.bones.wristR.add(a.hand)
      }
    }
    if (m.chatId && m.text && a.chatId !== m.chatId && t - (a.chatTime ?? -2) > 0.6) {
      a.chatTime = t
      a.chatId = m.chatId
      line(m.name, m.text, m.role || m.vip)
    }
    a.last = t
    a.info = m
    a.x = m.x
    a.z = m.z
    const previousPeerHp = a.hp
    a.hp = m.hp
    if (previousPeerHp > 0 && Number(m.hp) <= 0 && target === id) {
      line(p.name, 'kills ' + m.name, 'KILL FEED')
      gameControl({
        action: 'player_event', event_type: 'player_kill',
        actor_name: p.name, target_name: m.name, details: { peer_id: id },
      }).catch(() => {})
    }
    a.cap.visible = m.cap
    a.bag.visible = m.bag
    if (a.ride !== m.ride || a.model !== m.model) {
      a.model = m.model
      if (a.car) scene.remove(a.car)
      a.ride = m.ride
      a.car = m.ride ? addModel(Object.hasOwn(cars, m.model) ? m.model : 'scooter') : null
    }
    if (
      !jailed() &&
      !safe() &&
      !safe(a) &&
      m.target === net.id &&
      m.stamp !== a.stamp &&
      !rooms.active &&
      !m.indoor &&
      distance(a) < (m.ranged ? 11.8 : 3.7) &&
      canDuel(m, netState()) &&
      t - (a.damage ?? -1) > 0.3
    ) {
      a.stamp = m.stamp
      a.damage = t
      hurt(m.kick ? 6 : 5)
    }
    if (m.crew && m.flag >= 0 && m.flag < 24) p.land[m.flag] = m.crew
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
    if (
      m.sold === net.id &&
      buy === id &&
      m.item === a.order &&
      [...loot, 'ภาพวาด', 'ไม้ฝึก', 'ตราสถาบัน'].includes(m.item) &&
      (m.item !== 'ไม้ฝึก' || slots(p) < capacity(p)) &&
      p.money >= 100
    ) {
      buy = ''
      p.money -= 100
      p.items.push(m.item)
      notice('รับ ' + m.item + ' แล้ว')
      saveGame()
    }
  }
  function water(x, z) {
    return (
      ocean(db, x, z) ||
      view.nearby.some((o) => o.type === 'water' && abs(x - o.x) < 13.97 && abs(z - o.z) < 27)
    )
  }
  function blocked(x, z) {
    const radius = ride === 2 ? 1.08 : ride ? 0.52 : 0.3
    const g = gateAt(db, x, z)
    if (g && g[3] > p.open && abs(g[2] === 1 ? x - g[0] : z - g[1]) < 1.4 + radius) {
      if (t - lastReport > 2) {
        notice('สะพานยังปิด • ทำบททดสอบท้ายเกาะ')
        lastReport = t
      }
      return true
    }
    return (
      !insideWorld(world, x, z, 2) ||
      (ride && water(x, z) !== isMarine(current())) ||
      view.blockers.some(([a, b, w, h]) => abs(a - x) < w + radius && abs(b - z) < h + radius)
    )
  }
  function move(dx, dz) {
    const g = gateAt(db, p.x + dx, p.z + dz)
    if (!g || abs(g[2] === 1 ? p.x - g[0] : p.z - g[1]) > 9) toll = null
    if (
      g &&
      ride &&
      g[3] <= p.open &&
      g !== toll &&
      abs(g[2] === 1 ? p.x + dx - g[0] : p.z + dz - g[1]) < 2
    ) {
      if (p.money < 10) {
        notice('ค่าผ่านทาง ฿10 • ลงรถเดินข้ามได้')
        velocity = 0
        return
      }
      toll = g
      p.money -= 10
      notice('สะพานข้ามเกาะ −฿10')
    }
    if (!blocked(p.x + dx, p.z)) p.x += dx
    if (!blocked(p.x, p.z + dz)) p.z += dz
  }
  function drive(id) {
    scooter.rotation.x = 0
    ride = id
    covering = false
    velocity = 0
    if (!id) {
      for (const [dx, dz] of [
        [1.65, 0],
        [-1.65, 0],
        [0, 2.8],
        [0, -2.8],
      ]) {
        if (!blocked(p.x + dx, p.z + dz)) {
          p.x += dx
          p.z += dz
          break
        }
      }
    } else {
      const ob = ride === 1 ? scooter : taxi
      p.x = ob.position.x
      p.z = ob.position.z
      targetAngle = angle = ob.rotation.y
      theta = angle - PI
      notice('W / S เร่ง–ถอย • A / D เลี้ยว • E ลงรถ')
    }
  }
  function crime() {
    if (rooms.active || repair || jailed() || safe()) return notice('จุดนี้งดก่อเหตุ')
    if (ride || match || quest || job) return
    const o = [
      ...civilians,
      ...view.nearby.filter((n) => ['mart', 'inn', 'hall', 'mini', 'garage', 'cart'].includes(n.type)),
    ].find((n) => distance(n) < 3.5)
    if (!o || wanted > 0) return notice('เข้าใกล้ร้านหรือ NPC เมื่อไม่มีดาว')
    if (o.kind === 'npc') o.flee = t + 7
    p.red += o.name === 'ธนาคาร' ? 480 : o.name === 'ร้านทอง' ? 310 : 125
    alertPolice()
  }
  function fail(reason) {
    gameControl({
      action: 'player_event',
      event_type: reason.includes('จมน้ำ') ? 'drowning' : 'player_death',
      actor_name: p.name,
      details: { reason, x: p.x, z: p.z },
    }).catch(() => {})
    line('SYSTEM', p.name + ' เสียชีวิต', 'DEATH')
    clear(foes)
    clear(allies)
    quest = monsterQuest = match = job = null
    mode = 0
    release()
    p.hp = p.maxHp
    p.sp = 100
    repair = 0
    combo = fury = until = 0
    covering = false
    comboTime = -50
    p.money = Math.max(0, p.money - 80)
    const locked = reason.includes('จับ')
    waypoint = attraction = null
    if (locked) {
      p.jail = Date.now() + 60000
      p.red = 0
    }
    const [x, z] = places[p.lastTown]
    travel(x + 52, z + (locked ? -16 : 2))
    notice(reason + (locked ? ' • พักที่สถานี 60 วิ' : ' • ส่งโรงพยาบาล') + ' −฿80')
  }
  function hurt(n) {
    if (covering) n *= 0.4
    const shield = Math.min(n, p.armor)
    p.armor -= shield
    p.hp = clamp(p.hp - n + shield, 0, p.maxHp)
    $('profile').animate([{ filter: 'brightness(2) sepia(1)' }, { filter: 'none' }], 230)
    if (!p.hp) fail('หมดแรง')
  }
  function wave() {
    const j = quest.wave
    const n = j === 5 ? 1 : 1 + floor(j / 2)
    for (let k = 0; k < n; k++) {
      const f = actor(
        rivals[j - 1],
        j === 5 ? '#2d2232' : '#a4343b',
        p.x + (k - (n - 1) * 0.5) * 2.1,
        p.z - 5 - k,
        'enemy',
        j === 5 ? 305 : 90 + 8 * j,
      )
      f.level = 1 + quest.town + Math.floor(quest.q.index / 2)
      f.name += ' Lv.' + f.level
      if (j === 5) {
        f.root.scale.setScalar(1.24)
        f.cap.visible = true
      }
      foes.push(f)
    }
    notice(j === 5 ? 'LAST BOSS' : 'WAVE ' + j + ' / 4')
  }
  function accept(guide) {
    if (
      city() > p.open ||
      rooms.active ||
      quest ||
      job ||
      match ||
      wanted ||
      ride ||
      !guide ||
      distance(guide) > 3.6
    )
      return notice('คุยกับครูเมื่อว่าง')
    clear(foes)
    quest = { name: story[p.school] + ' • ' + guide.q.title, wave: 1, q: guide.q, town: city() }
    const [x, z] = places[city()]
    quest.walk = { x, z: z + 25, name: 'ลานทดสอบ' }
    panel.close()
    notice('ไปยังหมุดสีทอง • ลานทดสอบ')
  }
  function alertPolice(msg = 'มีผู้แจ้งเหตุ') {
    wanted = Math.min(5, wanted + 1)
    pursuit = 26 + wanted * 6
    lastReport = t
    memory[0] = 100
    memory[1] = p.cap ? 100 : 0
    memory[2] = ride ? 100 : 0
    notice(msg + ' • ' + '★'.repeat(wanted))
  }
  function release() {
    clear(guards)
    memory.fill(0)
    wanted = pursuit = arrest = 0
  }
  function chase(a, dt, rate, stop) {
    const d = distance(a)
    a.root.rotation.y = atan2(p.x - a.x, p.z - a.z)
    const walking = d > stop && !(a.stun > t)
    if (walking) {
      a.x += ((p.x - a.x) / d) * dt * rate
      a.z += ((p.z - a.z) / d) * dt * rate
    }
    if (!(a.stun > t)) a.root.rotation.z = 0
    a.root.position.set(a.x, 0, a.z)
    pose(a, t, walking ? 0.81 : 0, clamp((t - a.hit) * 2.7, 0, 1))
    return d
  }
  function patrol(dt) {
    const area = region(db, p.x, p.z)
    if (!isSea(area[0])) {
      if (city() > p.open) {
        if (!wanted) {
          wanted = 3
          alertPolice('เขตยังไม่เปิด')
        }
        if (guards.some((g) => distance(g) < 14)) return fail('ถูกจับในเขตปิด')
      } else p.lastTown = city()
    }
    for (const [j, g] of db.gates.entries()) {
      const d = hypot(p.x - g[0], p.z - g[1])
      if (d > 90 || g[3] <= p.open) {
        if (barriers[j]) barriers[j].visible = false
        continue
      }
      const o = (barriers[j] ??= addModel('barrier'))
      o.visible = true
      o.position.set(g[0], 0, g[1])
      o.rotation.y = g[2] === 1 ? PI / 2 : 0
      o.scale.x = 1
    }
    if (wanted) {
      if (guards.length < 1 + wanted * 2) {
        const i = guards.length,
          phi = i * 2.4 + 0.7,
          high = wanted >= 4 && i % 2 === 1
        const g = actor(
          high ? 'ทหาร' : wanted >= 3 ? 'ตำรวจพิเศษ' : 'ตำรวจ',
          high ? '#364734' : wanted >= 3 ? '#273349' : '#604535',
          p.x + sin(phi) * (16 + i),
          p.z + cos(phi) * (16 + i),
          'police',
          120 + wanted * 42,
        )
        g.level = 1 + wanted * 2 + Number(high)
        guards.push(g)
      }
      let close = false,
        seen = false
      for (const g of guards) {
        const d = chase(g, dt, 2.75 + wanted * 0.42, 1.22)
        if (d < 18) seen = true
        if (d < 1.75) close = true
      }
      arrest = clamp(arrest + dt * (close ? 1 : -2), 0, 3)
      if (arrest >= 2.6) return fail('ถูกจับ')
      if (!seen && t - lastReport > 3) {
        pursuit -= dt * (2 - Math.max(...memory) / 100)
        memory.forEach((n, i) => (memory[i] = Math.max(0, n - dt * 2)))
        if (pursuit <= 0) {
          wanted--
          if (!wanted) {
            release()
            notice('สิ้นสุดการตามจับ')
          } else {
            pursuit = 8
            while (guards.length > 1 + wanted * 2) erase(guards.pop())
          }
        }
      }
    }
    const schoolTime = lesson(p.minutes) >= 0 && p.lastClass !== floor(p.minutes / 60)
    if (!schoolTime || t < immune || quest || job || wanted || match || ride || !at(school(), 56)) {
      if (schoolPatrol) {
        erase(schoolPatrol)
        schoolPatrol = null
        grip = 0
      }
    } else {
      if (!schoolPatrol)
        schoolPatrol = actor('สายตรวจโรงเรียน', '#387581', school()[0] + 3, school()[1] + 7, 'guide')
      const d = chase(schoolPatrol, dt, 2.18, 1.16)
      grip = clamp(grip + dt * (d < 1.76 ? 1 : -1.3), 0, 3.1)
      if (grip >= 3) {
        const q = school()
        travel(q[0] + 1.5, q[1])
        notice('กลับเข้าคาบ • ' + attend(p))
        saveGame()
      }
    }
  }
  function spawnMonsterWave() {
    if (!monsterQuest) return
    const stage = getMonsterStage(monsterQuest.stageId)
    if (!stage) return
    const isBoss = monsterQuest.wave === 5
    const members = isBoss
      ? [{ id: stage.boss.id, name: stage.boss.name, hp: stage.boss.hp, level: stage.boss.level, color: '#34243d', boss: true }]
      : stage.waves[monsterQuest.wave - 1].enemies.map((id) => ({ id, ...MONSTER_ENEMY_TYPES[id] }))
    members.forEach((member, index) => {
      const x = p.x + (index - (members.length - 1) * 0.5) * 2.35
      const z = p.z - 5 - (index % 2) * 1.4
      const enemy = actor(member.name, member.color || '#963c43', x, z, 'enemy', Math.round(member.hp * (isBoss ? 1 : stage.waves[monsterQuest.wave - 1].hpScale)))
      enemy.level = member.level || 1
      enemy.monsterQuestId = stage.id
      enemy.monsterBoss = Boolean(member.boss)
      if (enemy.monsterBoss) {
        enemy.root.scale.multiplyScalar(1.24)
        enemy.cap.visible = true
      }
      foes.push(enemy)
    })
    notice(isBoss ? 'BOSS • ' + stage.boss.name : stage.faction + ' • WAVE ' + monsterQuest.wave + ' / 4')
  }
  function startMonsterQuest(stageId) {
    const stage = getMonsterStage(stageId)
    if (!stage || stage.order > p.monsterProgress.unlockedStage)
      return notice('เคลียร์ด่านก่อนหน้าเพื่อปลดล็อกแก๊งนี้')
    if (jailed() || rooms.active || quest || monsterQuest || job || match || wanted || ride || swim || safe())
      return notice('ออกมาบนถนนในเขตต่อสู้ และจบกิจกรรมเดิมก่อน')
    clear(foes)
    monsterQuest = { stageId: stage.id, wave: 1, startedAt: Date.now() }
    panel.close()
    spawnMonsterWave()
    saveGame()
  }
  function finishMonsterWave() {
    if (!monsterQuest || foes.length) return
    if (monsterQuest.wave < 5) {
      p.sp = 100
      p.hp = clamp(p.hp + 30, 0, p.maxHp)
      monsterQuest.wave++
      spawnMonsterWave()
      return
    }
    const stage = getMonsterStage(monsterQuest.stageId)
    if (!stage) {
      monsterQuest = null
      return
    }
    if (!p.monsterProgress.completed.includes(stage.id)) p.monsterProgress.completed.push(stage.id)
    p.monsterProgress.unlockedStage = Math.max(p.monsterProgress.unlockedStage, Math.min(8, stage.order + 1))
    monsterQuest = null
    collect(180, 500)
    notice('ปราบ ' + stage.faction + ' สำเร็จ • ' + stage.clue)
    saveGame()
  }
  function finishQuestWave() {
    if (foes.length || !quest) return
    if (quest.wave < 5) {
      p.sp = 100
      p.hp = clamp(p.hp + 33, 0, p.maxHp)
      quest.wave++
      wave()
      return
    }
    const { q, town } = quest
    if (!p.records.includes(q.code)) p.records.push(q.code)
    quest = null
    p.items.push('ตราสถาบัน')
    collect(160, 420)
    if (q.index === 2 && town === p.open && p.open < 7) {
      p.open++
      notice('เปิดเส้นทาง • ' + db.towns[p.open])
    }
    saveGame()
    refreshGuides()
  }
  function defeatCombatTarget(targetActor) {
    erase(targetActor)
    if (targetActor.kind === 'police') {
      guards.splice(guards.indexOf(targetActor), 1)
      alertPolice()
      return
    }
    const index = foes.indexOf(targetActor)
    if (index >= 0) {
      foes.splice(index, 1)
      collect(16, 28)
      if (targetActor.monsterQuestId && monsterQuest?.stageId === targetActor.monsterQuestId) finishMonsterWave()
      else finishQuestWave()
    }
  }
  function strike(kick) {
    if (jailed() || attraction) return
    if (!rooms.active && safe()) return notice('เขตปลอดภัย • ออกจากลานก่อนต่อสู้')
    if (panel.open || p.sp < 5 || swim || t - lastHit < 0.34 || repair) return
    if (rooms.active) {
      if (!rooms.inside?.name.includes('ยิม')) return
      lastHit = t
      didKick = kick
      style = (style % 8) + 1
      audio.tone(kick ? 136 : 98, 0.095, 35)
      notice(practise(p, kick))
      return
    }
    const ranged = isRanged(p.gear) && !kick
    if (ride && !ranged) return
    if (p.gear && !kick) {
      if (cooldown > t) return notice('ไอเทมกำลังพัก')
      const durability = p.wears[p.gear] ?? 100
      if (durability <= 0) return notice('ไอเทมชำรุด • เปลี่ยนที่วงล้อ')
      if (ranged && !p.ammo) return notice('กระสุนเกมหมด')
      if (ranged) p.ammo--
      p.wears[p.gear] = Math.max(0, durability - 1)
      if (durability < 30 && durability % 9 === 0) {
        cooldown = t + 2
        notice('ไอเทมขัดข้องชั่วคราว')
      }
    }
    lastHit = t
    didKick = kick
    action = 0.01
    p.sp -= 5
    audio.tone(ranged ? 227 + catalog.indexOf(p.gear) * 23 : kick ? 145 : 109, ranged ? 0.22 : 0.11, 46)
    const hostiles = [
      ...foes,
      ...guards,
      ...[...peers.values()].filter((n) => !safe(n) && !n.info.indoor && canDuel(netState(), n.info)),
    ]
    const reach = WEAPON_PROFILES[p.gear]?.reach || (ranged ? 11 : 2.65)
    const near = (list) =>
      list
        .filter((a) => a.hp > 0 && distance(a) < reach)
        .sort((a, b) => distance(a) - distance(b))[0]
    const a = near(hostiles) || (!quest && !match && !job && near(civilians))
    if (ranged) {
      pulse.visible = mist.visible = true
      pulse.position.set(p.x, 1.3, p.z)
      mist.position.copy(pulse.position)
    }
    if (!a) return
    $('impact').hidden = false
    setTimeout(() => ($('impact').hidden = true), 125)
    if (!ride) angle = targetAngle = atan2(a.x - p.x, a.z - p.z)
    if (a.kind === 'npc') {
      a.flee = t + 9
      a.hp -= 10
      alertPolice('NPC แจ้งเหตุ')
      if (a.hp <= 0) {
        erase(a)
        civilians.splice(civilians.indexOf(a), 1)
      }
      return
    }
    if (t - comboTime > 3.6) combo = 0
    const next = advanceCombo(
      { chain: combo, lastAt: comboTime, rank: lastMoveRank, lastMove: lastMoveName, totalHits: 0 },
      t,
      { kick, weapon: p.gear, airborne: jumpY > 0.45 },
    )
    combo = next.chain
    comboTime = t
    lastMoveName = next.lastMove
    lastMoveRank = next.rank
    style = next.move.pose
    if (until <= t) fury = clamp(fury + next.move.furyGain)
    if (a.kind === 'peer') {
      target = [...peers].find(([, n]) => a === n)[0]
      stamp++
      return
    }
    if (a.kind === 'police' && t - lastReport > 4) alertPolice()
    const baseDamage = comboDamage(hitPower(p, a.level || 1, kick), next.move)
    const critical = isCriticalCombo(next.chain, next.move.id)
    const damage = criticalDamage(baseDamage, critical)
    a.hp -= damage
    a.stun = t + next.move.stun + (critical ? 0.22 : 0)
    a.root.rotation.z = Math.min(0.58, 0.16 + next.chain * 0.025 + (critical ? 0.12 : 0))
    const impactDirection = angle
    const knockback = critical ? 1.05 : next.chain >= 4 ? 0.52 : 0.18
    a.x += sin(impactDirection) * knockback
    a.z += cos(impactDirection) * knockback
    a.root.position.set(a.x, 0, a.z)
    if (critical || next.chain >= 4) {
      pulse.visible = mist.visible = true
      pulse.position.set(a.x, 0.92, a.z)
      mist.position.copy(pulse.position)
      pulse.scale.setScalar(critical ? 2.6 : 1.7)
      mist.scale.setScalar(critical ? 2.1 : 1.35)
    }
    $('impact').textContent = (critical ? 'CRITICAL  ' : '') + '-' + damage
    if (critical) notice('CRITICAL HIT • ' + next.rank + ' RANK • ' + next.lastMove + ' • -' + damage)
    else if (next.chain >= 5) notice(next.rank + ' RANK • ' + next.lastMove + ' • -' + damage)
    if (a.hp > 0) return
    defeatCombatTarget(a)
  }
  function ultimate() {
    if (jailed() || attraction || rooms.active || ride || swim || safe())
      return notice('ท่าไม้ตายใช้ได้ในพื้นที่ต่อสู้')
    const move = specialMove(fury)
    if (!move) return notice('สะสมเกจพลังอย่างน้อย 65% ก่อน')
    const targets = [...foes, ...guards].filter((a) => a.hp > 0 && distance(a) <= move.radius)
    if (!targets.length) return notice('ไม่มีศัตรูอยู่ในระยะ ' + move.radius + ' ม.')
    fury = Math.max(0, fury - move.cost)
    specialUntil = t + 0.62
    lastHit = t
    didKick = true
    style = 8
    action = 0.01
    pulse.visible = mist.visible = true
    pulse.position.set(p.x, 0.72, p.z)
    mist.position.copy(pulse.position)
    pulse.scale.setScalar(move.radius * 0.58)
    mist.scale.setScalar(move.radius * 0.43)
    audio.tone(move.cost >= 100 ? 72 : 112, 0.56, move.cost >= 100 ? 920 : 660)
    const defeated = []
    let totalDamage = 0
    for (const enemy of targets) {
      const damage = Math.max(1, Math.round(hitPower(p, enemy.level || 1, true) * move.multiplier))
      enemy.hp -= damage
      enemy.stun = t + move.stun
      enemy.root.rotation.z = 0.34
      totalDamage += damage
      if (enemy.hp <= 0) defeated.push(enemy)
    }
    let kills = 0
    for (const enemy of defeated) {
      erase(enemy)
      if (enemy.kind === 'police') {
        guards.splice(guards.indexOf(enemy), 1)
        alertPolice()
      } else {
        const index = foes.indexOf(enemy)
        if (index >= 0) {
          foes.splice(index, 1)
          kills++
        }
      }
    }
    if (kills) collect(kills * 16, kills * 28)
    finishQuestWave()
    $('impact').textContent = move.name + '  -' + totalDamage
    notice(move.name + ' • ' + targets.length + ' เป้าหมาย • ความเสียหาย ' + totalDamage)
  }
  function updateAI(dt) {
    if (jailed()) return
    if (quest?.walk && distance(quest.walk) < 3 && !ride) {
      delete quest.walk
      wave()
    }
    patrol(dt)
    for (const a of foes) {
      const companion = combatCompanions
        .filter((ally) => ally.combatAlly && t < ally.combatAllyUntil && ally.hp > 0)
        .sort((left, right) => {
          const leftScore = hypot(a.x - left.x, a.z - left.z) - (left.combatProfile?.id === 'guardian' ? 2.2 : 0)
          const rightScore = hypot(a.x - right.x, a.z - right.z) - (right.combatProfile?.id === 'guardian' ? 2.2 : 0)
          return leftScore - rightScore
        })[0]
      const playerDistance = distance(a)
      const companionDistance = companion ? hypot(a.x - companion.x, a.z - companion.z) : Infinity
      if (safe() || (!quest && !match && playerDistance > 6 && companionDistance > 6)) {
        pose(a, t, 0)
        continue
      }
      if (companion && companionDistance < playerDistance + 1.5) {
        a.root.rotation.y = atan2(companion.x - a.x, companion.z - a.z)
        if (companionDistance > 1.48 && !(a.stun > t)) {
          a.x += ((companion.x - a.x) / Math.max(0.001, companionDistance)) * dt * (1.9 + (a.level || 1) * 0.036)
          a.z += ((companion.z - a.z) / Math.max(0.001, companionDistance)) * dt * (1.9 + (a.level || 1) * 0.036)
          a.root.position.set(a.x, 0, a.z)
          pose(a, t, 0.81)
        } else if (t - a.hit > 1.87 && !(a.stun > t)) {
          a.hit = t
          companion.hp -= 5 + Math.min(4, (a.level || 1) * 0.35)
          pose(a, t, 0)
          if (companion.hp <= 0) {
            companion.hp = 0
            companion.combatAlly = false
            companion.allyKnockedOut = true
            companion.allyRecoveryAt = t + ALLY_RECOVERY_SECONDS
            companion.assistRetryAt = Math.max(companion.assistRetryAt || 0, t + ALLY_ASSIST_COOLDOWN_SECONDS)
            const allyIndex = combatCompanions.indexOf(companion)
            if (allyIndex >= 0) combatCompanions.splice(allyIndex, 1)
            notice(companion.name + ' หมดแรง • ต้องพักฟื้น 45 วินาที')
          }
        }
      } else {
        const d = chase(a, dt, 1.9 + (a.level || 1) * 0.036, 1.48)
        if (d < 1.92 && t - a.hit > 1.87 && !(a.stun > t)) {
          a.hit = t
          hurt(2 + Math.min(6, (a.level || 1) * 0.52))
        }
      }
    }
    for (const a of guides) {
      if (distance(a) < 9) a.root.rotation.y = atan2(p.x - a.x, p.z - a.z)
      pose(a, t, 0)
    }

    for (const n of civilians) {
      if (n.allyKnockedOut && t >= (n.allyRecoveryAt || Infinity)) {
        n.allyKnockedOut = false
        n.hp = allyRecoveryHp(n.max)
        notice(n.name + ' พักฟื้นแล้ว • กลับมาช่วยได้เมื่อเพื่อนพร้อม')
      }
      if (
        n.assistEligible && !n.allyKnockedOut && !n.combatAlly && !n.assistRequestPending &&
        foes.length && distance(n) < 6 && t >= (n.assistRetryAt || 0) && !safe()
      ) {
        if (account?.characterId) {
          n.assistRequestPending = true
          gameControl({ action: 'npc_ally_assist', character_id: account.characterId, npc_id: n.socialId })
            .then((assist) => {
              if (!assist?.ok) throw new Error('เซิร์ฟเวอร์ยังไม่อนุญาตให้ช่วย')
              n.combatProfile = allyCombatProfile(n)
              n.max = n.combatProfile.maxHp
              n.hp = n.max
              n.nextAllyAttackAt = t
              n.nextAllyHealAt = t + n.combatProfile.healCooldown
              n.combatAlly = true
              n.combatAllyUntil = t + Number(assist.duration_seconds || 25)
              n.assistRetryAt = t + ALLY_ASSIST_COOLDOWN_SECONDS
              n.allyKnockedOut = false
              if (!combatCompanions.includes(n)) combatCompanions.push(n)
              notice(n.name + ' เข้ามาช่วยต่อสู้แล้ว!')
            })
            .catch((error) => {
              const message = error?.message || ''
              n.assistRetryAt = t + (message.includes('พักหลังช่วยเหลือครั้งก่อน') ? ALLY_ASSIST_COOLDOWN_SECONDS : 20)
              console.info('[BATTLE FIGHT] ally assist rejected:', message || error)
            })
            .finally(() => { n.assistRequestPending = false })
        } else {
          n.combatProfile = allyCombatProfile(n)
          n.max = n.combatProfile.maxHp
          n.hp = n.max
          n.nextAllyAttackAt = t
          n.nextAllyHealAt = t + n.combatProfile.healCooldown
          n.combatAlly = true
          n.combatAllyUntil = t + 25
          n.assistRetryAt = t + ALLY_ASSIST_COOLDOWN_SECONDS
          n.allyKnockedOut = false
          if (!combatCompanions.includes(n)) combatCompanions.push(n)
          notice(n.name + ' เข้ามาช่วยต่อสู้แล้ว!')
        }
      }
      if (n.combatAlly && t >= n.combatAllyUntil) {
        n.combatAlly = false
        const index = combatCompanions.indexOf(n)
        if (index >= 0) combatCompanions.splice(index, 1)
      }
      if (n.combatAlly && t < n.combatAllyUntil && !safe()) {
        const combatProfile = n.combatProfile || (n.combatProfile = allyCombatProfile(n))
        if (allyCanHeal(n, t, p.hp, p.maxHp)) {
          const healed = Math.min(combatProfile.healAmount, p.maxHp - p.hp)
          p.hp = Math.min(p.maxHp, p.hp + healed)
          n.nextAllyHealAt = t + combatProfile.healCooldown
          if (healed > 0) notice(n.name + ' ช่วยปฐมพยาบาล +' + healed + ' HP')
        }
        const enemyTarget = foes
          .filter((enemy) => enemy.hp > 0)
          .sort((left, right) => hypot(left.x - n.x, left.z - n.z) - hypot(right.x - n.x, right.z - n.z))[0]
        if (enemyTarget) {
          const dx = enemyTarget.x - n.x, dz = enemyTarget.z - n.z, d = hypot(dx, dz)
          n.root.rotation.y = atan2(dx, dz)
          if (d > combatProfile.attackRange) {
            n.x += (dx / Math.max(0.001, d)) * dt * combatProfile.speed
            n.z += (dz / Math.max(0.001, d)) * dt * combatProfile.speed
            n.root.position.set(n.x, 0, n.z)
            pose(n, t, 0.9)
          } else if (allyCanAttack(n, t)) {
            n.nextAllyAttackAt = t + combatProfile.attackCooldown
            enemyTarget.hp -= combatProfile.damage
            pose(n, t, 0, 0)
            if (enemyTarget.hp <= 0) defeatCombatTarget(enemyTarget)
          } else {
            pose(n, t, 0)
          }
        } else {
          const dx = p.x - n.x, dz = p.z - n.z, d = hypot(dx, dz)
          if (d > 2.8) {
            n.x += (dx / Math.max(0.001, d)) * dt * combatProfile.speed
            n.z += (dz / Math.max(0.001, d)) * dt * combatProfile.speed
            n.root.position.set(n.x, 0, n.z)
            n.root.rotation.y = atan2(dx, dz)
            pose(n, t, 0.82)
          } else {
            pose(n, t, 0)
          }
        }
        continue
      }
      if (n.summonTarget && t < n.summonUntil) {
        const dx = p.x - n.x, dz = p.z - n.z, d = hypot(dx, dz)
        if (d > 2.65) {
          n.x += (dx / Math.max(0.001, d)) * dt * 2.75
          n.z += (dz / Math.max(0.001, d)) * dt * 2.75
          n.root.position.set(n.x, 0, n.z)
          n.root.rotation.y = atan2(dx, dz)
          pose(n, t, 0.82)
        } else {
          n.summonTarget = false
          n.root.rotation.y = atan2(p.x - n.x, p.z - n.z)
          pose(n, t, 0)
        }
        continue
      }
      if (n.summonTarget && t >= n.summonUntil) n.summonTarget = false
      const fleeing = t < n.flee
      n.z = n.spawnZ + sin(t * 0.52 + n.phase) * 2.46 + (fleeing ? 5 : 0)
      n.root.position.z = n.z
      n.root.rotation.y = cos(t * 0.52 + n.phase) > 0 ? 0 : PI
      pose(n, t, 0.48)
    }
    for (const d of drops) d.mesh.rotation.y = t * 2
    for (const [id, a] of peers) {
      if (t - a.last > 9) {
        erase(a)
        peers.delete(id)
        continue
      }
      const m = a.info
      a.root.visible = !m.indoor && m.ride !== 2 && distance(a) < 52
      a.root.position.lerp(v.set(m.x, 0, m.z), Math.min(1, dt * 16))
      a.root.rotation.y = m.angle
      if (a.car) {
        a.car.visible = !m.indoor && distance(a) < 52
        a.car.position.copy(a.root.position)
        a.car.rotation.y = m.angle
      }
      pose(a, t, m.speed, m.attack, m.kick, 0, 0, false, !!m.ride)
    }

    if (hypot(station[0] - p.x, station[1] - p.z) > 55 && !quest && !match) populate()
  }
  const usable = (o) =>
    db.anchors[o.type] ||
    [
      'station',
      'atm',
      'cart',
      'pump',
      'staff_kiosk',
      'spawn_garage',
      'bus_stop',
      'park_gate',
      'ferris_wheel',
      'carousel',
      'roller_coaster',
    ].includes(o.type)
  function visit(o) {
    if (match || quest || wanted || job) return notice('จบกิจกรรมก่อนเข้าร้าน')
    if (city() > p.open) return notice('เขตยังไม่เปิด')
    service = o
    if (o.type === 'spawn_garage') return menu(4)
    if (o.type === 'bus_stop') return menu(10)
    if (['staff_kiosk', 'park_gate', 'ferris_wheel', 'carousel', 'roller_coaster'].includes(o.type))
      return menu(10)
    if (['atm', 'cart', 'pump'].includes(o.type)) return menu(10)
    if (['ห้องพัก', 'บ้าน'].includes(o.name)) {
      if (p.legacyHome && !p.properties[coord(o)]) {
        p.properties[coord(o)] = o.name
        p.legacyHome = 0
      }
      if (!p.properties[coord(o)]) return menu(10)
      o = { ...o, private: true }
    }
    covering = false
    rooms.enter(o)
  }
  const npcNames = ['พลอย', 'อ้น', 'เจ', 'มิน', 'ตาล']
  const npcTiers = {
    stranger: 'คนแปลกหน้า', acquaintance: 'คนรู้จัก', friend: 'เพื่อน',
    close_friend: 'เพื่อนสนิท', trusted: 'คนที่ไว้ใจ',
  }
  function persistNpcState(npcId, state) {
    p.npcRelationships[npcId] = createSocialState(state)
    saveGame()
  }
  async function openNpcConversation(npc) {
    const npcId = npc.socialId || ('npc_' + city() + '_' + Math.max(0, npc.socialSlot || 0))
    let state = createSocialState({ ...(p.npcRelationships[npcId] || {}), npcId })
    if (account?.characterId) {
      try {
        const result = await gameControl({ action: 'npc_social_start', character_id: account.characterId, npc_id: npcId })
        state = createSocialState(result.state || state)
      } catch (error) {
        notice(error?.message || 'เชื่อมต่อข้อมูลความสัมพันธ์ไม่สำเร็จ')
        return
      }
    } else {
      state = startNpcConversation(state, npcId).state
    }
    persistNpcState(npcId, state)
    let currentTopic = 'introduction'
    const dialog = $('npcDialog')
    $('npcClose').onclick = () => dialog.close()
    const render = (reply) => {
      const tier = relationshipTier(state.relationship)
      $('npcTitle').textContent = npc.name
      $('npcRelationshipBar').style.width = state.relationship + '%'
      $('npcTier').textContent = (npcTiers[tier.id] || tier.label) + ' · ' + state.relationship + '/100'
      $('npcTopics').replaceChildren()
      for (const topic of availableTopics(state)) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = topic.label
        button.className = topic.id === currentTopic ? 'active' : ''
        button.onclick = () => { currentTopic = topic.id; render() }
        $('npcTopics').append(button)
      }
      $('npcLine').textContent = reply || (state.relationship >= 45
        ? 'ดีใจที่ได้คุยกันอีกนะ มีอะไรอยากเล่าให้ฟังไหม?'
        : state.relationship >= 20
          ? 'เริ่มคุ้นหน้ากันแล้ว มีเรื่องอะไรอยากคุยไหม?'
          : 'สวัสดี เราเพิ่งเจอกันครั้งแรก ยินดีที่ได้รู้จัก')
      $('npcChoices').replaceChildren()
      for (const choice of dialogueChoices(state, currentTopic)) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = choice.text
        button.onclick = async () => {
          button.disabled = true
          try {
            let result
            if (account?.characterId) {
              result = await gameControl({
                action: 'npc_social_choice', character_id: account.characterId,
                npc_id: npcId, topic_id: currentTopic, choice_id: choice.id,
              })
              state = createSocialState(result.state || state)
            } else {
              result = chooseDialogue(state, currentTopic, choice.id)
              if (!result.ok) throw new Error(result.reason)
              state = result.state
            }
            persistNpcState(npcId, state)
            const delta = Number(result.delta || 0)
            const replyText = delta > 0
              ? 'NPC ยิ้มและดูเป็นกันเองมากขึ้น ความสัมพันธ์ +' + delta
              : 'NPC ดูไม่ค่อยพอใจ ความสัมพันธ์ ' + delta
            render(replyText)
          } catch (error) {
            button.disabled = false
            notice(error?.message || 'ส่งบทสนทนาไม่สำเร็จ')
          }
        }
        $('npcChoices').append(button)
      }
      if (account?.characterId && state.relationship >= 20) {
        const giftButton = document.createElement('button')
        giftButton.type = 'button'
        giftButton.className = 'npc-gift'
        giftButton.textContent = 'รับของขวัญตามระดับความสัมพันธ์'
        giftButton.onclick = async () => {
          giftButton.disabled = true
          try {
            const result = await inventoryControl({
              action: 'claim_gift',
              character_id: account.characterId,
              npc_id: npcId,
              request_id: crypto.randomUUID(),
            })
            notice('ได้รับของขวัญ: ' + result.item_id)
            render('ขอบใจที่รับของขวัญนะ!')
          } catch (error) {
            giftButton.disabled = false
            notice(error?.message || 'รับของขวัญไม่สำเร็จ')
          }
        }
        $('npcChoices').append(giftButton)
      }
    }
    render()
    if (!dialog.open) dialog.showModal()
  }
  async function summonClassmate(npcId) {
    const state = createSocialState(p.npcRelationships[npcId] || {})
    const match = /^npc_([0-7])_([0-1])$/.exec(npcId)
    if (!match) return notice('โทรเรียกได้เฉพาะเพื่อนร่วมสถาบัน')
    try {
      const assistEligible = state.relationship >= 70
      if (account?.characterId) {
        await gameControl({ action: 'npc_summon', character_id: account.characterId, npc_id: npcId })
      } else {
        const result = requestNpcPhoneCall({
          npc: { id: npcId, kind: 'classmate' }, state, hasPhone: true, now: Date.now(),
        })
        if (!result.ok) return notice(result.reason)
      }
      let npc = civilians.find((entry) => entry.socialId === npcId)
      const slot = Number(match[2])
      if (!npc) {
        npc = actor(npcNames[slot], ['#38888a', '#c75a40'][slot], p.x + 18, p.z + 18, 'npc', 120)
        npc.socialSlot = slot
        npc.socialId = npcId
        npc.socialKind = 'classmate'
        npc.school = p.school
        npc.phase = slot
        npc.flee = 0
        civilians.push(npc)
      }
      npc.summonTarget = true
      npc.summonUntil = t + 45
      npc.assistEligible = assistEligible
      npc.assistRequestPending = false
      npc.assistRetryAt = 0
      panel.close()
      notice(assistEligible
        ? 'กำลังโทรหา ' + npc.name + ' • เพื่อนสนิทพร้อมช่วยเมื่อมีการต่อสู้'
        : 'กำลังโทรหา ' + npc.name + ' • เพื่อนกำลังเดินทางมาหา')
    } catch (error) {
      notice(error?.message || 'โทรเรียกเพื่อนไม่สำเร็จ')
    }
  }
  function interact() {
    if (jailed()) return
    if (attraction)
      return {
        label: 'ลงเครื่องเล่น',
        run: () => {
          attraction = null
        },
      }
    if (!rooms.active && !ride && waypoint?.jobId != null && distance(waypoint) < 4) {
      return {
        label: 'สมัคร • ' + waypoint.name,
        run() {
          const i = waypoint.jobId
          waypoint = null
          startJob(i)
        },
      }
    }
    if (rooms.active) return rooms.insideCommand()
    if (repair)
      return {
        label: 'ยกเลิกซ่อม',
        run() {
          repair = 0
        },
      }
    if (grip > 0)
      return {
        label: 'ดิ้น • ' + Math.round((grip / 3) * 100) + '%',
        run() {
          grip = 0
          immune = t + 14
          notice('หลุดจากสายตรวจ')
        },
      }
    if (ride)
      return {
        label: 'ลงรถ',
        run() {
          drive(0)
          memory[2] *= 0.72
        },
      }
    const opts = []
    function add(o, max, label, run) {
      const d = distance(o)
      if (d < max) opts.push({ d, label, run })
    }
    for (const [k, ob, id] of [
      [bikeKey, scooter, 1],
      [carKey, taxi, 2],
    ]) {
      if (!ob.visible) continue
      const npc = id === 2 && !carReady
      add(ob.position, id === 1 ? 2.55 : 3.35, (npc ? 'ชิงรถ ' : 'ขับ ') + cars[k][0], () => {
        if (repair) return notice('กำลังซ่อมรถ')
        if (npc) return steal(ob, k, true)
        p.vehicle = k
        drive(id)
      })
    }
    if (traffic.visible)
      add(traffic.position, 4, 'ชิงรถ ' + cars[trafficKey][0], () => steal(traffic, trafficKey))
    for (const n of guides) if (!quest && !match) add(n, 3.5, n.q.id + ' • ' + n.q.title, () => accept(n))
    for (const n of civilians) add(n, 3.7, 'พูดคุย • ' + n.name, () => { void openNpcConversation(n) })
    for (const node of resourceVisuals.values()) {
      if (!node.mesh.visible) continue
      const d = resourceDistance(p, node)
      if (canInteractWithResource(p, node)) {
        const label = (RESOURCE_LABELS[node.resource_type] || 'ทรัพยากร') + ' • ' + node.item_id
        opts.push({
          d,
          label: 'เก็บ ' + label,
          run: async () => {
            if (!account?.characterId) return notice('ต้องเข้าสู่ระบบเพื่อเก็บทรัพยากรออนไลน์')
            try {
              await saveCharacter(account, JSON.parse(JSON.stringify(p)), db.schools)
              const result = await inventoryControl({
                action: 'gather', character_id: account.characterId,
                node_id: node.node_id, request_id: crypto.randomUUID(),
              })
              node.mesh.visible = false
              const respawnSeconds = Number(result.respawn_seconds || node.respawn_seconds || 300)
              node.respawn_at = new Date(Date.now() + respawnSeconds * 1000).toISOString()
              applyResourceRespawn(node)
              notice('เก็บ ' + result.item_id + ' × ' + result.quantity + ' สำเร็จ')
              saveGame()
            } catch (error) {
              notice(error?.message || 'เก็บทรัพยากรไม่สำเร็จ')
            }
          },
        })
      }
    }

    for (const o of drops)
      add(o, 2, 'เก็บ ' + o.name, () => {
        const message = acquire(p, o.name)
        if (message) return notice(message)
        scene.remove(o.mesh)
        drops.splice(drops.indexOf(o), 1)
        notice('เข้ากระเป๋าแล้ว • Q เลือก')
        saveGame()
      })
    const stair = rooms.stairs()
    if (stair && !wanted && !quest && !match && !job)
      return { label: 'ขึ้นสถานี', run: () => rooms.climb(stair) }
    for (const o of view.nearby)
      if (usable(o) && o.type !== 'station')
        add(o, o.type === 'pump' ? 3 : 3.55, (db.anchors[o.type] ? 'เข้า ' : '') + o.name, () => visit(o))
    return opts.sort((a, b) => a.d - b.d)[0]
  }
  function use() {
    interact()?.run()
  }

  function jump() {
    if (jailed() || attraction) return
    if (ride === 1 && velocity > 4) {
      wheelieUntil = t + 1.15
      return
    }
    if (!rooms.active && !ride && !vy && !jumpY && !swim && p.sp >= 11) {
      vy = 6.26
      p.sp -= 11
      audio.tone(180, 0.17, 380)
    }
  }
  const input = bind($, {
    wheel,
    cover,
    rage,
    ultimate,
    chat,
    shoot,
    jump,
    use,
    menu,
    strike,
    crime,
    camera() {
      cameraMode = (cameraMode + 1) % 3
      const profiles = [
        { zoom: 7.1, tilt: 0.23, label: 'CHASE • มุมติดตาม' },
        { zoom: 12.4, tilt: 0.16, label: 'WIDE • มุมเมือง' },
        { zoom: 4.8, tilt: 0.42, label: 'ACTION • มุมต่อสู้' },
      ]
      zoom = profiles[cameraMode].zoom
      tilt = profiles[cameraMode].tilt
      notice(profiles[cameraMode].label)
    },
    turn(a, b) {
      if (rooms.active) return rooms.turn(a, b)
      theta += a
      tilt = clamp(tilt + b, 0.12, 1.29)
    },
    zoom(a) {
      zoom = clamp(zoom + a, 3.4, 18)
    },
  })
  function motion(dt) {
    const [right, down, run] = jailed() || attraction ? [0, 0, false] : input(),
      mag = hypot(right, down),
      k = Math.max(1, mag)
    swim = water(p.x, p.z) && !jumpY && !ride
    const sprint = run && p.sp > 1
    speed = mag ? Math.min(1, mag) * (sprint ? 1 : 0.72) : 0
    if (mag || ride) covering = false
    if (repair) speed = 0
    if (ride) {
      const ob = ride === 1 ? scooter : taxi,
        v = state(),
        maxSpeed = cars[current()][2] + Math.min(6, p.rideStyle)
      v.fuel = clamp(v.fuel - abs(velocity) * dt * 0.009)
      v.hp = clamp(v.hp - dt * (v.fault ? 1.3 : abs(velocity) * 0.0015))
      velocity = clamp(velocity - down * dt * 12, -6, maxSpeed)
      velocity *= Math.exp(-dt * (down ? 0.22 : 2.1))
      if (!v.hp || !v.fuel) velocity = 0
      angle -= right * dt * 1.88 * (velocity < 0 ? -1 : 1)
      targetAngle = angle
      const diff = angle - PI - theta
      if (mag) theta += atan2(sin(diff), cos(diff)) * Math.min(1, dt * 4)
      const steps = Math.ceil((abs(velocity) * dt) / 0.35)
      for (let i = 0; i < steps; i++)
        move((sin(angle) * velocity * dt) / steps, (cos(angle) * velocity * dt) / steps)
      ob.position.set(p.x, isMarine(current()) ? -0.65 : 0, p.z)
      if (ride === 1) scooter.rotation.x = t < wheelieUntil ? -0.32 : 0
      ob.rotation.y = angle
    } else if (!repair && mag && t - lastHit > 0.19) {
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
    player.root.visible = ride !== 2
    action = clamp((t - lastHit) / 0.36, 0, 1)
    const workType = job && !ride
      ? job.mode === 'woodcutting' && job.stage === 'storage'
        ? 'carry'
        : distance(job) < 4 ? job.mode : ''
      : ''
    carryWood(!!job && job.mode === 'woodcutting' && job.stage === 'storage')
    pose(player, t * (sprint ? 1.35 : 1), speed, action, didKick, style, jumpY * 0.82, swim, !!ride, workType)
    if (covering) {
      player.bones.trunk.position.y -= 0.34
      player.bones.trunk.rotation.x = 0.5
    }
    if (didKick && style === 4 && action < 1) player.root.rotation.y += action * PI * 2
    const radius = zoom * (ride ? (current() === 'thai_bus' ? 2.1 : 1.27) : 1)
    cameraTarget.set(
      p.x + sin(theta) * cos(tilt) * radius,
      0.89 + sin(tilt) * radius,
      p.z + cos(theta) * cos(tilt) * radius,
    )
    cam.position.lerp(cameraTarget, Math.min(1, dt * 8.5))
    cameraLook.set(
      p.x + (cameraMode === 0 ? sin(angle) * 0.62 : 0),
      (current() === 'thai_bus' && ride ? 1.67 : 1.28) + jumpY * 0.27,
      p.z + (cameraMode === 0 ? cos(angle) * 0.62 : cameraMode === 1 ? 0.8 : 0),
    )
    cam.lookAt(cameraLook)
    if (attraction) {
      const { o, start } = attraction,
        phase = (t - start) * 0.52
      const high = o.type === 'ferris_wheel'
      cam.position.set(
        o.x + Math.sin(phase) * 17,
        high ? 17 - 13 * cos(phase) : 5 + sin(phase * 3) * 2,
        o.z + Math.cos(phase) * 17,
      )
      cam.lookAt(o.x, high ? 10 : 2, o.z)
      if (t - start > 12) attraction = null
    }
    vehicles(dt)
    audio.update(
      p.mute,
      velocity,
      ride,
      water(p.x + 10, p.z) || water(p.x - 10, p.z) || swim,
      p.rain,
      speed && !ride && !swim && !jumpY,
      train.visible && distance(train.position) < 23,
    )
  }

  function startJob(i) {
    const career = CAREER_BY_ID[i]
    if (!career) return notice('ไม่พบงานนี้')
    if (
      jailed() ||
      rooms.active ||
      repair ||
      isSea(region(db, p.x, p.z)[0]) ||
      city() > p.open ||
      (['delivery', 'taxi', 'black_delivery', 'escort'].includes(career.mode) && career.vehicle !== 'any' && p.open === 0)
    )
      return notice('ต้องอยู่ในเขตที่เปิดแล้ว • งานขนส่งระยะไกลต้องปลดล็อกเมืองถัดไป')
    if (match || quest || wanted || job) return notice('ทำกิจกรรมเดิมให้จบก่อน')
    const x = p.x,
      z = p.z,
      far = places[city() === 0 ? 1 : 0],
      angle = Math.round((x - 12) / 64) * 64 + 32
    const offsets = [
      [-20, -42], [-20, 73], [-20, -118], [0, 0], [0, 0], [0, 0], [0, 0],
      [0, 0], [0, 0], [0, 0], [0, 0], [-16, 24], [0, 0], [22, -18], [24, 28], [36, 17], [0, 0],
    ]
    let pickup = [x + offsets[i][0], z + offsets[i][1]]
    if (i < 3) pickup = [angle - 20, z + offsets[i][1]]
    const dropoff = ['delivery', 'taxi', 'black_delivery', 'escort'].includes(career.mode)
      ? career.mode === 'taxi'
        ? [x + 146, z + 112]
        : career.mode === 'delivery'
          ? i === 6 ? far : [x + (i === 1 ? -158 : 172), z + (i === 1 ? -96 : 126)]
          : far
      : far
    if (i === 14) pickup = [x + 8, z + 12]
    if (i === 15) pickup = [x + 38, z + 15]
    if (i === 12) pickup = [x + 2, z - 30]
    if (pickup.some((n) => Math.abs(n) > 10200)) pickup = [x - 20, z + 20]
    const checkpoints = career.mode === 'street_race'
      ? [[x + 58, z + 24], [x + 122, z - 56], [x - 35, z - 132]]
      : null
    job = {
      ...career,
      name: career.name,
      x: clamp(pickup[0], -10220, 10220),
      z: clamp(pickup[1], -10220, 10220),
      dropoff: { x: clamp(dropoff[0], -10220, 10220), z: clamp(dropoff[1], -10220, 10220) },
      duration: career.duration,
      done: 0,
      completedCycles: 0,
      stage: career.mode === 'heist' ? 'infiltrate' : career.mode === 'street_race' ? 'race' : career.requiresVehicle ? 'pickup' : 'work',
      checkpoint: 0,
      checkpoints,
      warned: false,
      passenger: null,
      storage: { x: clamp(x + 22, -10220, 10220), z: clamp(z + 18, -10220, 10220) },
      returnPoint: { x: clamp(pickup[0], -10220, 10220), z: clamp(pickup[1], -10220, 10220) },
    }
    if (career.mode === 'heist') clear(foes)
    panel.close()
    const risk = career.category === 'illegal' ? ' • งานเสี่ยง/ผิดกฎหมาย' : ''
    notice(career.name + risk + (career.requiresVehicle ? ' • นำรถไปรับงานตามหมุด' : ' • ทำงานตามขั้นตอนที่จุดเป้าหมาย'))
  }

  function completeCareerJob() {
    if (!job) return
    const active = job
    const career = CAREER_BY_ID[active.id]
    if (!career) return
    if (active.passenger) erase(active.passenger)
    if (career.mode !== 'woodcutting' && ['farming','mining','fruit','planting','fishing'].includes(career.mode))
      p.resources += Math.max(1, active.completedCycles)
    if (career.mode === 'craft') p.items.push('ภาพวาด')
    const reward = careerPayout(career, Math.max(1, active.completedCycles), 1)
    const wantedChance = career.wantedChance || 0
    job = null
    collect(reward.xp, reward.cash)
    if (wantedChance && Math.random() < wantedChance) alertPolice('ภารกิจเสี่ยง • มีผู้แจ้งเบาะแส')
    gameControl({
      action: 'player_event',
      event_type: 'job_complete',
      actor_name: p.name,
      details: { job_id: career.id, job_name: career.name, category: career.category, xp: reward.xp, cash: reward.cash },
    }).catch(() => {})
  }

  function jobVehicleReady(career) {
    if (!ride) return false
    if (career.vehicle === 'taxi') return ride === 2 && current() === 'taxi'
    if (career.vehicle === 'car') return ride === 2 && !isBike(current()) && !isMarine(current())
    return true
  }
  const allies = []
  function begin(i) {
    if (jailed() || rooms.active || city() > p.open || repair || isSea(region(db, p.x, p.z)[0]))
      return notice('ออกมาบนถนนก่อน')
    if (quest || job || wanted || match) return notice('ทำกิจกรรมเดิมให้จบก่อน')
    panel.close()
    clear(foes)
    mode = i
    team = p.school % 2
    const [x, z] = places[city()]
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
      for (let j = 0; j < n; j++)
        foes.push(actor(rivals[j % 4], '#b03737', x + (j % 2 ? 2 : -2), z - 7 - j * 2, 'enemy', 125))
      if (i === 2)
        for (let j = 0; j < 3 - other.filter((a) => a.info.team === team).length; j++) {
          allies.push(actor('ทีมเรา ' + (j + 1), '#1789bf', x - 2 + j * 2, z + 1, 'ally'))
        }
      match.participants = new Set([...peers].filter(([, a]) => a.info.mode === i).map(([id]) => id))
      notice(i === 1 ? 'อยู่ในวงจนเป็นคนสุดท้าย' : 'ทีมสีน้ำเงิน • บอตเติมตำแหน่งว่าง')
    }
  }
  function cancel() {
    mode = 0
    quest = monsterQuest = job = match = null
    clear(foes)
    clear(allies)
    ring.visible = false
  }
  function win() {
    cancel()
    collect(95, 210)
  }
  function progress(dt) {
    ring.visible = false
    liveCanvas.hidden = job?.id !== 5
    if (job?.id === 5 && job.mode === 'craft') artwork(job.done / 12)
    if (job) {
      const d = distance(job)
      if (job.mode === 'heist') {
        if (job.stage === 'infiltrate' && d < 4 && !ride) {
          const guardsToSpawn = ENEMY_ARCHETYPES.filter((enemy) => enemy.id === 'warehouse-guard' || enemy.id === 'gang-enforcer')
          guardsToSpawn.forEach((enemy, index) => {
            const guard = actor(enemy.name, enemy.color, job.x + (index ? 2.2 : -2.2), job.z - 5 - index, 'enemy', enemy.hp)
            guard.level = enemy.level
            foes.push(guard)
          })
          job.stage = 'combat'
          notice('เริ่มปล้นโกดัง • กำจัดยามและคุ้มกันทีม')
        } else if (job.stage === 'combat' && foes.length === 0) {
          job.stage = 'escape'
          job.x = job.dropoff.x
          job.z = job.dropoff.z
          notice('หยิบของสำเร็จ • หนีไปยังจุดส่งมอบ')
        } else if (job.stage === 'escape' && d < 5 && ride) {
          completeCareerJob()
        }
      } else if (job.mode === 'street_race') {
        if (ride && jobVehicleReady(job) && job.checkpoints?.[job.checkpoint]) {
          const [cx, cz] = job.checkpoints[job.checkpoint]
          if (hypot(p.x - cx, p.z - cz) < 5) {
            job.checkpoint++
            if (job.checkpoint >= job.checkpoints.length) completeCareerJob()
            else {
              const [nx, nz] = job.checkpoints[job.checkpoint]
              job.x = nx
              job.z = nz
              notice('ผ่านด่านแข่ง ' + job.checkpoint + '/' + job.checkpoints.length)
            }
          }
        }
      } else if (['delivery', 'taxi', 'black_delivery', 'escort'].includes(job.mode)) {
        if (d < 5) {
          if (!jobVehicleReady(job)) {
            if (!job.warned) {
              job.warned = true
              notice(job.mode === 'taxi' ? 'ต้องขับรถแท็กซี่มารับผู้โดยสาร' : 'นำรถมารับสินค้า/ผู้โดยสารก่อน')
            }
          } else if (job.stage === 'pickup') {
            job.stage = 'dropoff'
            job.x = job.dropoff.x
            job.z = job.dropoff.z
            job.warned = false
            if (job.mode === 'taxi') {
              job.passenger = actor('ผู้โดยสาร', '#d39a72', taxi.position.x, taxi.position.z, 'guide', 100)
              job.passenger.root.removeFromParent()
              taxi.add(job.passenger.root)
              job.passenger.root.position.set(0, 0.35, -0.18)
              job.passenger.root.scale.multiplyScalar(0.68)
              job.passenger.root.visible = true
              notice('ผู้โดยสารขึ้นรถแล้ว • ขับไปส่งยังปลายทาง')
            } else {
              notice(job.mode === 'black_delivery' ? 'รับพัสดุลับแล้ว • ส่งโดยหลีกเลี่ยงตำรวจ' : 'รับสินค้าแล้ว • ไปส่งให้ถึงปลายทาง')
            }
          } else {
            completeCareerJob()
          }
        }
      } else if (job.mode === 'escort') {
        // Kept as a transport contract; the route uses the same pickup/drop-off handshake.
      } else if (job.mode === 'heist') {
        // The heist stage machine above handles infiltration, combat and escape.
      } else if (job.mode === 'woodcutting' && job.stage === 'storage') {
        if (d < 4 && !ride) {
          p.resources++
          job.completedCycles++
          if (job.completedCycles >= job.cycles) {
            completeCareerJob()
          } else {
            job.stage = 'work'
            job.x = clamp(job.returnPoint.x + (job.completedCycles % 2 ? 6 : -6), -10220, 10220)
            job.z = clamp(job.returnPoint.z + (job.completedCycles % 2 ? -4 : 5), -10220, 10220)
            notice('เก็บท่อนไม้เข้าคลังแล้ว • กลับไปตัดต้นถัดไป (' + job.completedCycles + '/' + job.cycles + ')')
          }
        }
      } else if (['woodcutting', 'farming', 'craft', 'mechanic', 'mining', 'fruit', 'planting', 'fishing'].includes(job.mode)) {
        if (d < 4 && !ride) {
          job.done += dt
          if (job.done >= job.duration) {
            job.done = 0
            if (job.mode === 'woodcutting') {
              job.stage = 'storage'
              job.x = job.storage.x
              job.z = job.storage.z
              notice('ตัดไม้เสร็จ • ถือท่อนไม้สองมือไปเก็บที่คลัง')
            } else {
              job.completedCycles++
              if (['farming', 'mining', 'fruit', 'planting', 'fishing'].includes(job.mode))
                p.resources++
              if (job.completedCycles >= job.cycles) {
                completeCareerJob()
              } else {
                const actions = {
                  farming: 'เก็บผลผลิต • ไปยังแปลงถัดไป',
                  mining: 'ขุดแร่ได้ • ย้ายไปจุดขุดถัดไป',
                  fruit: 'เก็บผลไม้ได้ • เลือกต้นถัดไป',
                  planting: 'ปลูกแปลงนี้แล้ว • ไปแปลงถัดไป',
                  fishing: 'ได้ปลาแล้ว • หย่อนเบ็ดรอบต่อไป',
                  mechanic: 'ซ่อมงานย่อยเสร็จ • รับคันถัดไป',
                  craft: 'สร้างชิ้นงานแล้ว • ทำขั้นตอนต่อไป',
                }
                notice(actions[job.mode] + ' (' + job.completedCycles + '/' + job.cycles + ')')
                const shift = job.completedCycles % 2 ? 5 : -5
                job.x = clamp(job.x + shift, -10220, 10220)
                job.z = clamp(job.z + (job.completedCycles % 2 ? -4 : 6), -10220, 10220)
              }
            }
          }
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
  function destination() {
    if (quest?.walk) return quest.walk
    if (job && !job.duration) return job
    if (match && mode === 3) {
      const [x, z] = match.path[match.count]
      return { x, z }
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
      !rooms.active &&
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
        a.name +
        (a.kind === 'police' || a.kind === 'enemy' || a.kind === 'peer'
          ? '  ' + Math.ceil(a.hp) + ' HP'
          : '')
    }
  }
  function map(cn, full = false) {
    const c = cn.getContext('2d'),
      w = cn.width,
      scale = full ? w / (edge * 2) : w / 145
    const X = (x) => w / 2 + (x - (full ? 0 : p.x)) * scale,
      Z = (z) => w / 2 + (z - (full ? 0 : p.z)) * scale
    c.fillStyle = '#133651'
    c.fillRect(0, 0, w, w)
    const rect = (x, z, b, h, color) => {
      c.fillStyle = color
      c.fillRect(X(x - b * 0.5), Z(z - h * 0.5), b * scale, h * scale)
    }
    function dot(x, z, r, color, label = '') {
      c.fillStyle = color
      c.beginPath()
      c.arc(X(x), Z(z), r, 0, 2 * PI)
      c.fill()
      if (label) {
        c.font = 'bold 13px sans-serif'
        c.fillText(label, X(x) + 6, Z(z) - 7)
      }
    }
    if (full) {
      for (const [tile, x, z, i] of db.zones) {
        if (!isSea(tile)) rect(x - 32, z - 32, 262, 262, i > p.open ? '#344054' : '#28655a')
        else
          for (const axis of ['X', 'Z'])
            if (tile === 'bridge' + axis || tile === 'bridgeCross')
              rect(x - 32, z - 32, axis === 'X' ? 259 : 36, axis === 'X' ? 36 : 259, '#acbfd1')
      }
      c.save()
      c.lineWidth = 1
      c.strokeStyle = '#b9e1f443'
      for (let i = 1; i < 20; i++) {
        c.beginPath()
        c.moveTo((i * w) / 20, 0)
        c.lineTo((i * w) / 20, w)
        c.moveTo(0, (i * w) / 20)
        c.lineTo(w, (i * w) / 20)
        c.stroke()
      }
      c.setLineDash([4, 4])
      c.strokeStyle = '#e89ae1'
      c.lineWidth = 1.45
      for (const line of db.express) {
        c.beginPath()
        line.forEach(([x, z], j) => (j ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))))
        c.stroke()
      }
      c.restore()
      for (const [i, loop] of db.rail.entries()) {
        c.beginPath()
        loop.forEach(([x, z], j) => (j ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))))
        c.closePath()
        c.strokeStyle = i > p.open ? '#7489a6' : '#77c8ff'
        c.stroke()
        for (const [x, z] of loop) dot(x, z, 2.5, '#ebfaff')
      }
      for (const [x, z, dir] of db.gates) rect(x, z, dir === 1 ? 268 : 32, dir === 1 ? 32 : 268, '#d4c5ae')
      places.forEach(([x, z], i) => dot(x, z, 6, i > p.open ? '#aab4c3' : '#ffe1a0', db.towns[i]))
    } else {
      for (const [tile, x, z] of db.zones) {
        if (abs(x - p.x) > 248 || abs(z - p.z) > 248) continue
        if (!isSea(tile)) rect(x - 32, z - 32, 257, 257, '#263343')
        else
          for (const axis of ['X', 'Z'])
            if (tile === 'bridge' + axis || tile === 'bridgeCross')
              rect(x - 32, z - 32, axis === 'X' ? 256 : 11, axis === 'X' ? 11 : 256, '#798898')
      }
      for (const [key, tr] of view.roads) {
        const x = tr.elements[12],
          z = tr.elements[14]
        if (key === 'canal') rect(x, z, 28, 63, '#156184')
        else if (key === 'junction') rect(x, z, 10, 10, '#758599')
        else {
          const ns = abs(tr.elements[0]) > 0.5
          rect(x, z, ns ? 10 : 54, ns ? 54 : 10, '#758599')
        }
      }
      for (const [x, z, b, h] of view.blockers) rect(x, z, b * 2, h * 2, '#516176')
      for (const o of view.nearby)
        if (usable(o))
          dot(o.x, o.z, o.type === 'station' ? 6 : 3, o.type === 'station' ? '#409fff' : '#81d7b1')
      for (const a of guides) dot(a.x, a.z, 5, '#ffd167', a.q.id)
      for (const a of guards) dot(a.x, a.z, 4, '#ff495e')
      for (const a of foes) dot(a.x, a.z, 3, '#e88970')
      for (const a of peers.values()) if (!a.info.indoor) dot(a.x, a.z, 4, '#c898ff')
      if (wanted) {
        c.beginPath()
        c.arc(w / 2, w / 2, 30 + wanted * 8, 0, PI * 2)
        c.strokeStyle = '#ff546e'
        c.lineWidth = 2
        c.stroke()
      }
    }
    const d = destination()
    if (d) {
      const k = full ? 1 : Math.min(1, 62 / (distance(d) || 1))
      dot(p.x + (d.x - p.x) * k, p.z + (d.z - p.z) * k, 8, '#ffbf55')
    }
    c.save()
    c.translate(X(p.x), Z(p.z))
    c.rotate(PI - angle)
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(0, -12)
    c.lineTo(-8, 9)
    c.lineTo(0, 6)
    c.lineTo(8, 9)
    c.fill()
    c.restore()
  }
  function hud() {
    $('warning').textContent = wanted
      ? '★'.repeat(wanted) +
        '☆'.repeat(5 - wanted) +
        (arrest ? ' ' + Math.round((arrest / 2.6) * 100) + '%' : '')
      : ''
    const badges = $('recognition')
    badges.hidden = !wanted
    if (wanted) {
      if (!badges.children.length)
        for (const n of ['ชุด', 'หมวก', 'รถ']) {
          const b = document.createElement('span')
          b.textContent = n
          badges.append(b)
        }
      memory.forEach((n, i) => badges.children[i].style.setProperty('--n', n + '%'))
    }
    $('combo').textContent =
      t - comboTime < 3.6 && combo > 1
        ? combo + ' × COMBO  •  ' + lastMoveRank + '  •  ' + lastMoveName
        : ''
    $('rage').firstElementChild.style.width = (until > t ? ((until - t) * 100) / frenzy(p) : fury) + '%'
    $('burstBtn').hidden = fury < 100
    $('specialBtn').hidden = fury < 65
    $('specialBtn').textContent = fury >= 100 ? 'ULTIMATE' : 'BREAKER'
    $('wheelBtn').textContent = (p.gear || 'มือเปล่า') + (isRanged(p.gear) ? ' • ' + p.ammo : '') + ' ▾'
    $('hideBtn').textContent = covering ? 'ออก' : 'กำบัง'
    const v = state()
    $('way').textContent =
      rooms.caption ||
      (ride
        ? cars[current()][0] +
          ' • น้ำมัน ' +
          floor(v.fuel) +
          '% • สภาพ ' +
          floor(v.hp) +
          '%' +
          (v.fault ? ' ⚠' : '')
        : repair
          ? 'ซ่อมรถ ' + Math.ceil(repair - t) + ' วิ'
          : until > t
            ? 'พลัง ' + Math.ceil(until - t) + ' วิ'
            : '')
    if (jailed()) $('way').textContent = 'สถานีตำรวจ • ' + Math.ceil((p.jail - Date.now()) / 1000) + ' วิ'
    else if (!rooms.active && !ride && safe()) $('way').textContent = 'เขตปลอดภัย • ลานต้อนรับ'
    $('rain').hidden = !p.rain || rooms.active
    $('reticle').hidden = rooms.active || !isRanged(p.gear)
    $('sp').style.opacity = p.sp >= 99.9 ? 0.28 : 1
    if (waypoint && waypoint.jobId == null && distance(waypoint) < 2.8) waypoint = null
    const d = destination()
    $('marker').textContent =
      d && !rooms.active ? '◆ ' + (d.name || 'เป้าหมาย') + ' · ' + Math.ceil(distance(d)) + ' ม.' : ''
  }

  function updateUI() {
    $('hud').dataset.wanted = wanted ? 'active' : ''
    $('user').textContent = p.name + '  ·  ฿' + p.money
    $('level').textContent = String(p.level).padStart(2, '0')
    $('hp').style.width = (p.hp * 100) / p.maxHp + '%'
    $('sp').style.width = p.sp + '%'
    $('xp').style.width = p.xp / p.level + '%'
    $('place').textContent = db.towns[city()]
    $('status').textContent =
      (net ? net.status + ' • ' + (peers.size + 1) + ' คน' : 'เล่นคนเดียว') +
      (ride ? ' • ' + Math.round(abs(velocity) * 3.6) + ' กม./ชม.' : '')
    $('clock').textContent = timeString(p.minutes) + ' • ' + floor(p.hp) + ' HP'
    hud()
    selected = interact()
    $('use').hidden = !selected
    $('use').querySelector('span').textContent = selected?.label || ''
    const i = lesson(p.minutes),
      needs = p.food < 15 ? 'หิว' : p.water < 15 ? 'กระหายน้ำ' : p.rest < 15 ? 'ง่วง' : ''
    $('quest').textContent = quest
      ? quest.walk
        ? quest.name + ' • ไปยังลานทดสอบ'
        : quest.name +
          ' · ' +
          (quest.wave === 5 ? 'BOSS' : 'WAVE ' + quest.wave + '/4') +
          ' • ' +
          foes.length +
          ' คน'
      : job
        ? job.name +
          ' • ' +
          (job.stage === 'pickup' ? 'รับสินค้า ' : job.stage === 'dropoff' ? 'ส่งปลายทาง ' : job.stage === 'escape' ? 'หลบหนี ' : job.stage === 'combat' ? 'ต่อสู้ ' : '') +
          (job.duration ? Math.ceil(job.duration - job.done) + ' วิ' : Math.ceil(distance(job)) + ' ม.')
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
              : 'M แผนที่ • หา AJ หรือ MK ที่ลานเกิด')
    map($('mini'))
    for (const a of [
      ...civilians,
      ...foes,
      ...allies,
      ...peers.values(),
      ...guides,
      ...guards,
      schoolPatrol,
    ])
      if (a) portrait(a)
  }
  function menu(index) {
    if (rooms.sleeping || jailed() || attraction) return
    if (!panel.open || topic !== index) panel.scrollTop = 0
    topic = index
    if (!panel.open) {
      panel.showModal()
      $('content').scrollTop = 0
    }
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
      if (i === 10 || i === 11 || (i === 12 && !admin)) return
      const b = el('button', label, $('tabs'))
      b.onclick = () => menu(i)
      if (i === index) b.className = 'active'
    })
    const info = (text) => el('p', text)
    const row = (text, caption, fn) => {
      const r = el('div', '')
      r.className = 'row'
      el('span', text, r)
      const b = el('button', caption, r)
      b.onclick = () => {
        const result = fn()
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
      info(`HP ${floor(p.hp)}  •  เกราะ ${p.armor}  •  สตามินา ${floor(p.sp)}`)
      info(`อิ่ม ${floor(p.food)}  •  น้ำ ${floor(p.water)}  •  พักผ่อน ${floor(p.rest)}`)
      info(
        'ฝึก ' +
          p.training +
          '/20 • ฝีมือ ' +
          p.power +
          ' • พลัง ' +
          frenzy(p) +
          ' วิ • จบ ' +
          p.records.length +
          ' ภารกิจ',
      )
      info(
        (account?.role || 'ผู้เยี่ยมชม') +
          ' • ' +
          (p.crew || 'อิสระ') +
          ' • เปิดแล้ว ' +
          (1 + p.open) +
          '/8 เกาะ • บ้าน ' +
          Object.keys(p.properties).length,
      )
      info('ความประพฤติ ' + p.conduct + ' • HP สูงสุด ' + p.maxHp + ' • ' + p.vip)
      if (account)
        row('รหัสกู้คืนบัญชีในเครื่อง', 'สร้างรหัสใหม่', () => {
          recovery(account).catch(() => notice('บันทึกรหัสไม่ได้'))
        })
      if (p.level >= 4 && !quest && !match && !wanted)
        db.schools.forEach((n, i) => {
          if (i !== p.school)
            row(n, 'ย้ายสถาบัน', () => {
              p.school = i
              replaceAvatar()
              refreshGuides()
            })
        })
      if (admin) info('โหมดผู้ดูแล • บันทึกแยกจากตัวละครออนไลน์')
      if (account && !admin && account.role !== 'Player') info('เข้าเล่นแบบออฟไลน์เพื่อใช้เมนูผู้ดูแล')
      const spawnTown = Math.min(city(), p.open)
      info('OFFICIAL SPAWN • เลือกจุดเกิดหลักของเมือง ' + db.towns[spawnTown])
      db.spawns[spawnTown].forEach(([sx, sz], spawnIndex) => {
        row('Official Spawn ' + (spawnIndex + 1) + (p.spawn === spawnIndex ? ' ✓' : ''), 'เกิดที่นี่', () => {
          p.lastTown = spawnTown
          p.spawn = spawnIndex
          travel(sx, sz)
          notice('เลือกจุดเกิดแล้ว • ' + db.towns[spawnTown] + ' / Spawn ' + (spawnIndex + 1))
        })
      })
      outfit()
      row('เสียงเมืองและเอฟเฟกต์', p.mute ? 'เปิด' : 'ปิด', () => {
        p.mute = !p.mute
      })
      row('บันทึกในเครื่องอัตโนมัติ', 'กลับหน้าแรก', () => {
        saveGame()
        location.reload()
      })
      info(
        'ลากเพื่อหมุนกล้อง • แตะ ◉ สลับมุม • จอยซ้ายเดินหรือขับ • E ขึ้นลงรถและโต้ตอบ • F แชท • G ก่อเหตุ',
      )
    }
    if (index === 1) {
      const cn = el('canvas', '')
      cn.width = cn.height = 540
      map(cn, true)
      info('20 × 20 เขต • 80 × 80 ช่องย่อย • 20.48 กม./ด้าน • แตะแผนที่เพื่อปักหมุด')
      cn.onclick = (e) => {
        const b = cn.getBoundingClientRect()
        setWaypoint({
          x: ((e.clientX - b.left) / b.width - 0.5) * edge * 2,
          z: ((e.clientY - b.top) / b.height - 0.5) * edge * 2,
          name: 'หมุดของฉัน',
        })
      }
      const art = el('details', '')
      el('summary', 'แผนที่ต้นแบบ • ภาพอ้างอิง', art)
      const img = el('img', '', art)
      img.className = 'atlas'
      img.src = './art/atlas.webp'
      img.alt = 'แผนที่แนวคิด Riverside'
      for (const [key, x, z, i] of db.zones)
        if (i <= p.open) {
          if (key.startsWith('themepark')) pinRow({ x, z: z - 82, name: 'สวนสนุก • ' + db.towns[i] })
          if (key === 'airport' || key === 'sports')
            pinRow({ x, z, name: key === 'sports' ? 'สนามกีฬา' : 'สนามบิน' })
        }
      for (const [j, [x, z]] of db.rail[p.lastTown].entries())
        pinRow({ x: x - 4, z: z + 23.8, name: 'สถานี ' + (j + 1) + ' • ' + db.towns[p.lastTown] })
      for (const [x, z, , n] of db.gates)
        if (n <= p.open + 1)
          pinRow({ x, z, name: 'ด่านสะพาน • ' + db.towns[n] + (n > p.open ? ' 🔒' : '') })
      for (const [i, [x, z]] of db.spawns[Math.min(city(), p.open)].entries())
        pinRow({ x, z, name: 'ลานต้อนรับ ' + (i + 1) })
      if (waypoint)
        row(waypoint.name, 'ลบหมุด', () => {
          waypoint = null
        })
      for (const q of contacts(p, db, city()))
        pinRow({ ...q, name: q.id + ' • ' + q.title + (q.done ? ' ✓' : '') })
      pinRow({ x: school()[0], z: school()[1], name: db.schools[p.school] })
      for (const [i, [x, z]] of places.entries()) {
        if (i <= p.open) pinRow({ x, z, name: db.towns[i] + ' • ลานหลัก' })
        else info('🔒 ' + db.towns[i] + ' • ผ่านบอส ' + db.towns[i - 1])
      }
      directory()
    }
    if (index === 2) {
      info(timeString(p.minutes) + ' • เข้าเรียน 08.00–13.00 น. ทุกสถาบัน')
      info(courses.map((c, i) => c + ' ' + p.skills[i]).join(' / '))
      row(lesson(p.minutes) < 0 ? 'นอกเวลาเรียน' : courses[lesson(p.minutes)], 'เข้าเรียน', () => {
        if (!at(school(), 33) || ride) return 'ลงรถที่แคมปัสของตนเอง'
        return attend(p)
      })
      row('พักถึงคาบถัดไป', 'พัก', () => {
        if (match || quest || wanted || job || !at(school(), 33)) return 'พักได้ที่สถาบันเมื่อว่าง'
        const hour = floor(p.minutes / 60) % 24
        p.minutes = (floor(p.minutes / 60) + (hour >= 12 ? 32 - hour : hour < 8 ? 8 - hour : 1)) * 60
        p.rest = 100
      })
      if (p.gear)
        row('สภาพไอเทม ' + (p.wears[p.gear] ?? 100) + '%', 'ฟื้นสภาพ', () => {
          if (!p.skills[1]) return 'ต้องเรียนซ่อมบำรุง'
          p.wears[p.gear] = 100
        })
      row('วัสดุ ' + p.resources + ' • ต้องใช้ 1 ชิ้น', 'สร้างเกราะ', () => {
        if (!p.skills[2] || !p.resources) return 'ใช้ทักษะ DIY และวัสดุจากงานเกษตรหรือตัดไม้'
        p.resources--
        p.armor = 50
      })
      row('อุปกรณ์ฝึกในเกม', 'ประดิษฐ์', () => {
        if (!p.skills[2] || !p.resources) return 'ต้องมี DIY และวัสดุ'
        const err = acquire(p, 'ไม้ฝึก')
        if (err) return err
        p.resources--
      })
      pinRow({ name: db.schools[p.school], x: school()[0], z: school()[1] })
      info(story[p.school] + ' • ทำ AJ กับ MK สลับกันได้ แล้วหา BK เมื่อถึง Lv.' + (city() + 2))
      for (const q of contacts(p, db, city()))
        pinRow({ ...q, name: q.id + ' • ' + q.title + (q.done ? ' ✓' : '') })
    }
    if (index === 3) {
      if (job) {
        const stages = {
          pickup: 'ไปรับสินค้า/ผู้โดยสาร',
          dropoff: 'กำลังนำส่งปลายทาง',
          infiltrate: 'เข้าถึงโกดังเป้าหมาย',
          combat: 'กำจัดยาม',
          escape: 'หลบหนีไปยังจุดส่งมอบ',
          race: 'ผ่านจุดเช็กพอยต์',
          work: 'กำลังทำงาน',
        }
        info(job.name + ' • ' + (stages[job.stage] || 'ทำงาน') + ' • รอบ ' + (job.completedCycles || 0) + '/' + job.cycles)
        const progressBar = el('progress', '')
        progressBar.max = job.duration || 1
        progressBar.value = job.done || 0
      }
      info('เลือกงานแล้วปักหมุด • เดินไปยังจุดรับงานแล้วกด E')
      const [x, z] = places[p.lastTown]
      const jobOffsets = [-2, 15, -10, 31, -43, 11, 33, -49, 44, -23, 26, 19, -56, 42, 52, 27, 36]
      for (const category of ['legal', 'illegal']) {
        info(careerCategoryLabel(category))
        CAREER_JOBS.filter((career) => career.category === category).forEach((career) => {
          pinRow({
            name: (category === 'illegal' ? '⚠ ' : '✓ ') + career.name,
            jobId: career.id,
            x: x + (career.id % 2 ? -19 : 0),
            z: z + jobOffsets[career.id],
          })
        })
      }
      row('ร้านค้าและ NPC ใกล้ตัว', 'ปล้น', () => {
        panel.close()
        crime()
      })
    }
    if (index === 13) {
      info('Inventory Server • ข้อมูลไอเทมของตัวละครนี้จากเซิร์ฟเวอร์')
      const refreshInventory = async () => {
        if (!account?.characterId) {
          info('กรุณาเข้าสู่ระบบและเลือกตัวละครออนไลน์เพื่อใช้กระเป๋าเซิร์ฟเวอร์')
          return
        }
        try {
          const result = await inventoryControl({ action: 'inventory_list', character_id: account.characterId })
          $('content').querySelectorAll('[data-inventory-row]').forEach((node) => node.remove())
          const entries = result.items || []
          if (!entries.length) {
            const empty = el('p', 'กระเป๋ายังว่าง • ไปเก็บทรัพยากรจากพื้นที่ต่าง ๆ')
            empty.dataset.inventoryRow = '1'
          }
          for (const item of entries) {
            const line = el('p', item.item_id + '  × ' + item.quantity)
            line.dataset.inventoryRow = '1'
          }
        } catch (error) {
          info('โหลดกระเป๋าไม่สำเร็จ: ' + (error?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'))
        }
      }
      const recipes = [
        ['wood_plank', 'ไม้แปรรูป', 'ไม้ 2 ชิ้น'],
        ['iron_ingot', 'แท่งเหล็ก', 'แร่เหล็ก 3 ชิ้น'],
        ['fishing_rod', 'คันเบ็ด', 'ไม้แปรรูป 2 + แท่งเหล็ก 1'],
        ['repair_kit', 'ชุดซ่อม', 'ไม้แปรรูป 1 + แท่งเหล็ก 1'],
      ]
      info('จุดทรัพยากร 3D • เข้าใกล้ไม่เกิน 6 เมตร แล้วกด E หรือปุ่มใช้งานเพื่อเก็บ')
      const resourceRefresh = el('button', 'โหลดจุดทรัพยากร')
      resourceRefresh.onclick = async () => {
        resourceRefresh.disabled = true
        try {
          const result = await inventoryControl({ action: 'resource_list', character_id: account.characterId })
          for (const node of result.nodes || []) addResourceNode(node)
          const nearby = [...resourceVisuals.values()].filter((node) => distance(node.mesh.position) < 25)
          info(nearby.length ? 'ใกล้ตัว: ' + nearby.map((node) => (RESOURCE_LABELS[node.resource_type] || 'ทรัพยากร') + ' ' + Math.ceil(resourceDistance(p, node)) + ' ม.').join(' • ') : 'ยังไม่มีจุดทรัพยากรใกล้ตำแหน่งนี้')
        } catch (error) {
          info('โหลดจุดทรัพยากรไม่สำเร็จ: ' + (error?.message || 'เซิร์ฟเวอร์ไม่พร้อม'))
        } finally {
          resourceRefresh.disabled = false
        }
      }
      info('สูตรคราฟต์ • ระบบจะหักวัตถุดิบและเพิ่มของผ่านเซิร์ฟเวอร์แบบ Atomic')
      for (const [recipeId, label, needs] of recipes) {
        const craftRow = el('div', '')
        craftRow.className = 'row'
        el('span', label + ' • ' + needs, craftRow)
        const craftButton = el('button', 'คราฟต์', craftRow)
        craftButton.onclick = async () => {
          if (!account?.characterId) return notice('ต้องเข้าสู่ระบบก่อน')
          craftButton.disabled = true
          try {
            const result = await inventoryControl({
              action: 'craft', character_id: account.characterId,
              recipe_id: recipeId, request_id: crypto.randomUUID(),
            })
            notice('คราฟต์สำเร็จ: ' + result.item_id)
            menu(13)
          } catch (error) {
            craftButton.disabled = false
            notice(error?.message || 'คราฟต์ไม่สำเร็จ')
          }
        }
      }
      const refreshButton = el('button', 'รีเฟรชกระเป๋า')
      refreshButton.onclick = refreshInventory
      void refreshInventory()
    }
    function setWaypoint(o) {
      waypoint = o
      panel.close()
      notice('ปักหมุด • ' + o.name)
    }
    function pinRow(o) {
      row(o.name + ' • ' + Math.ceil(distance(o)) + ' ม.', 'นำทาง', () => setWaypoint(o))
    }
    function directory() {
      const chosen = new Set()
      for (const o of [...view.nearby].sort((a, b) => distance(a) - distance(b))) {
        if (!usable(o) || chosen.has(o.name)) continue
        chosen.add(o.name)
        pinRow(o)
      }
    }
    function outfit() {
      row('เสื้อช็อปสถาบัน', 'สวม', () => {
        if (p.uniform) memory[0] *= 0.74
        p.uniform = 0
        replaceAvatar()
      })
      const wear = (k, n, v, price) => {
        const apply = () => {
          if (k === 'cap' || k === 'uniform') memory[k === 'cap' ? 1 : 0] *= 0.74
          p[k] = typeof v === 'boolean' ? !p[k] : v
          replaceAvatar()
        }
        if (p.items.includes(n)) row(n, p[k] === v ? 'สวมอยู่' : 'เลือก', apply)
        else if (index === 10)
          purchase(n, price, () => {
            p.items.push(n)
            apply()
          })
      }
      for (const [j, n] of ['แจ็กเก็ตดำ', 'เสื้อครีม', 'เสื้อแดง'].entries()) wear('uniform', n, j + 1, 135)
      for (const [k, n] of Object.entries({
        watch: 'นาฬิกา',
        headset: 'หูฟัง',
        cap: 'หมวก',
        bag: 'กระเป๋า',
        studs: 'ต่างหู',
        chain: 'สร้อย',
        glasses: 'แว่นตา',
      }))
        wear(k, n, true, 90)
      for (const [j, n] of ['ดำ', 'แดง', 'ขาว', 'เขียว'].entries())
        wear('shoe', 'รองเท้า' + n, j, j ? 80 : 0)
      for (const [k, n, m] of [
        ['style', 'ทรงผม', 3],
        ['hair', 'สีผม', 5],
        ['skin', 'ผิว', 5],
        ['face', 'ใบหน้า', 3],
      ])
        row(n, String(p[k] + 1) + ' / ' + m, () => {
          p[k] = (p[k] + 1) % m
          replaceAvatar()
        })
    }
    function gearBuy(n, cost, premium = false) {
      if (p.items.includes(n) || p.stash.includes(n)) return
      const wallet = premium ? 'credits' : 'money'
      row(n, premium ? cost + ' ◆' : '฿' + cost, () => {
        if (p[wallet] < cost) return 'ยอดไม่พอ'
        const err = acquire(p, n)
        if (err) return err
        p[wallet] -= cost
        return 'เก็บเข้ากระเป๋า • Q เลือก'
      })
    }
    function showroom(premium = false) {
      for (const [k, [name, price, spec, gas]] of Object.entries(cars)) {
        if (exclusive.includes(k) !== premium || p.owned.includes(k)) continue
        const label = name + ' • ' + Math.round(spec * 3.6) + ' กม./ชม. • ' + gas
        if (!premium) purchase(label, price, () => p.owned.push(k))
        else
          row(label, '180 ◆', () => {
            if (p.credits < 180) return 'เครดิตไม่พอ'
            p.credits -= 180
            p.owned.push(k)
          })
      }
    }
    function garage() {
      for (const k of p.owned)
        row(cars[k][0] + ' • ' + floor(state(k).hp) + '% • ' + cars[k][3], 'เรียกรถ', () => callCar(k))
      if (!ride && !rooms.active && (state().hp < 100 || state().fault)) {
        row('ซ่อมเอง • ' + (p.skills[0] ? 12 : 35) + ' วิ', repair ? 'กำลังซ่อม' : 'เริ่ม', () => {
          if (repair) return
          repair = t + (p.skills[0] ? 12 : 35)
          panel.close()
        })
      }
    }
    function cash() {
      if (p.red)
        row('เครดิตกิจกรรม ' + p.red, 'แลกรางวัล 50%', () => {
          if (wanted) return 'ยังติดดาว'
          p.money += floor(p.red / 2)
          p.red = 0
        })
      const input = el('input', '')
      input.type = 'number'
      input.placeholder = 'จำนวนเงิน'
      input.min = '1'
      input.inputMode = 'numeric'
      info('ยอดบัญชี ฿' + p.bank)
      for (const [a, b, label] of [
        ['bank', 'money', 'ถอน'],
        ['money', 'bank', 'ฝาก'],
      ])
        row('ATM', label, () => {
          const amount = Number(input.value)
          if (!Number.isSafeInteger(amount) || amount <= 0 || amount > p[a]) return 'ยอดไม่ถูกต้อง'
          p[a] -= amount
          p[b] += amount
        })
    }
    function shopPanel(o) {
      if (!o) return
      info(o.name)
      const n = o.name
      if (o.type === 'bus_stop') {
        info('เส้นทางในเมือง • ลงอัตโนมัติที่ลานต้อนรับ')
        for (const [index, [x, z]] of db.spawns[city()].entries()) {
          for (const [k, cost] of [
            ['thai_bus', 8],
            ['thai_pickup', 12],
            ['taxi', 35],
            ['thai_motorbike', 22],
          ]) {
            if (hypot(p.x - x, p.z - z) < 10) continue
            row(cars[k][0] + ' ไปยังลาน ' + (index + 1), '฿' + cost, () => {
              if (p.money < cost) return 'เงินไม่พอ'
              p.money -= cost
              panel.close()
              travel(x, z)
              notice('ถึงลาน ' + (index + 1) + ' • ' + db.towns[city()])
            })
          }
        }
      } else if (o.type === 'staff_kiosk') {
        const pic = el('img', '')
        pic.src = './art/riverside.webp'
        pic.className = 'atlas'
        pic.alt = 'วิทยาลัยเทคนิคริเวอร์ไซด์'
        info('คุยกับ AJ และ MK • ตามหมุดไปลานทดสอบ • เรียนที่วิทยาลัย 08.00–13.00 น.')
        if (!p.welcome)
          row('ทุนแรกเข้า', 'รับ ฿250', () => {
            p.welcome = true
            p.money += 250
          })
        row('ดูงานประจำเมือง', 'เปิด', () => menu(3))
      } else if (o.type === 'park_gate') {
        info('สวนสนุก • เดินไปหาเครื่องเล่นแล้วกด E')
        directory()
      } else if (['carousel', 'roller_coaster', 'ferris_wheel'].includes(o.type)) {
        purchase('ชมวิวรอบเครื่องเล่น 12 วิ', 25, () => {
          panel.close()
          attraction = { o, start: t }
        })
      } else if (['ห้องพัก', 'บ้าน'].includes(o.name) && !o.private) {
        purchase(n + ' • สิทธิ์ส่วนตัวในเซฟนี้', n === 'บ้าน' ? 3000 : 900, () => {
          p.properties[coord(o)] = n
          panel.close()
          visit(o)
        })
      } else if (o.private) {
        if (o.name === 'บ้าน')
          for (const [i, name] of ['พักผ่อน', 'ครัว', 'ห้องแต่งตัว', 'สตูดิโอ'].entries())
            row(name, 'ชั้น ' + (i + 1), () => {
              o.floor = i + 1
              rooms.furnish()
              panel.close()
            })
        info('ห้องส่วนตัว • เปลี่ยนเฉพาะเวลาของตัวเอง')
        for (const h of [2, 6, 8])
          row('นอน ' + h + ' ชม.', 'นอนและเซฟ', () => {
            if (confirm('บันทึกเกมและนอน ' + h + ' ชั่วโมง?')) {
              panel.close()
              rooms.sleep(h)
            }
          })
        purchase('เปลี่ยนชุดเฟอร์นิเจอร์', 95, () => {
          p.decor = (p.decor % 4) + 1
          rooms.furnish()
        })
      } else if (n === 'ธนาคาร' || o.type === 'atm') cash()
      else if (o.type === 'pump') {
        const k = current(),
          v = state(),
          field = el('input', '')
        field.type = 'number'
        field.placeholder = 'งบประมาณ ฿ • ลิตรละ 4'
        field.inputMode = 'numeric'
        info(cars[k][0] + ' • ต้องการ ' + cars[k][3] + ' • มี ' + floor(v.fuel) + '% • ผิดชนิดรถจะเสียหาย')
        for (const type of n === 'ดีเซล' ? ['ดีเซล'] : ['91', '95']) {
          row('หัวจ่าย ' + type, 'เติม', () => {
            const ob = isBike(k) ? scooter : taxi
            if (distance(ob.position) > 7) return 'นำรถมาที่จุดเติม'
            return refill(v, k, type, Number(field.value), p)
          })
        }
      } else if (n === 'รับซื้อรถ') {
        const k = stolenKey
        if (k) {
          const value = Math.max(55, floor((cars[k][1] * 0.23 * state(k).hp) / 100))
          row(cars[k][0], 'ขาย ฿' + value, () => {
            const ob = isBike(k) ? scooter : taxi
            if (distance(ob.position) > 14) return 'จอดรถใกล้ร้านก่อน'
            ob.visible = false
            stolenKey = ''
            p.money += value
            p.vehicle = 'scooter'
          })
        } else info('ไม่มีรถที่รับซื้อ')
      } else if (n === 'อู่ช่างกล') {
        purchase('ซ่อม ' + cars[current()][0], 110, fix)
        if (p.rideStyle < 6) purchase('ปรับแต่งรถ +' + (p.rideStyle + 1), 155, () => p.rideStyle++)
      } else if (n === 'โชว์รูม') showroom()
      else if (n === 'แฟชั่น' || n === 'ห้าง' || n === 'ร้านทอง') outfit()
      else if (n === 'สกิล') {
        if (p.training > p.power && p.power < 20)
          purchase('ฝีมือช่างกล • ' + (p.power + 1), 120 + p.power * 50, () => p.power++)
        else info('ไปฝึกที่ยิมก่อนซื้อสกิลขั้นถัดไป')
      } else if (o.type === 'dojo') {
        info(
          'ระดับฝึก ' +
            p.training +
            '/20 • ' +
            p.practice +
            '/' +
            trainCost(p) +
            ' • ปลดพลัง ' +
            frenzy(p) +
            ' วิ',
        )
        row('กด J / K หรือแตะต่อยและเตะในยิม', 'เริ่มซ้อม', () => panel.close())
      } else if (o.type === 'college') {
        row(db.schools[p.school], 'เข้าเรียน', () => (at(school(), 22) ? attend(p) : 'ไปที่สถาบันของคุณ'))
      } else if (n === 'คลังอุปกรณ์') {
        info('ร้านอาวุธ • ไอเทมสมมติในเกม • ช่อง ' + slots(p) + '/' + capacity(p) + '')
        if (equipment(p).some(isRanged)) purchase('กระสุนเกม ×30', 48, () => (p.ammo += 30))
        if (p.gear && catalog.includes(p.gear)) {
          if ((p.mods[p.gear] || 0) < 10)
            purchase('อัปเกรด ' + p.gear, 145, () => (p.mods[p.gear] = (p.mods[p.gear] || 0) + 1))
          purchase('ฟื้นสภาพไอเทม', 65, () => (p.wears[p.gear] = 100))
        }
        shop.forEach((n, i) => gearBuy(n, 130 + i * 35))
      } else
        for (const [n, cost, k] of foods)
          purchase(n, cost, () => (p[k] = clamp(p[k] + 55, 0, k === 'hp' ? p.maxHp : 100)))
      if (rooms.inside)
        row('กลับสู่ถนน', 'ออก', () => {
          panel.close()
          rooms.exit()
        })
    }
    if (index === 4) {
      info('โรงรถ • ลงรถแล้วกด E ที่ประตูเพื่อเข้าใช้บริการ')
      garage()
      directory()
    }
    if (index === 5) {
      info(
        'กระเป๋า ' +
          slots(p) +
          '/' +
          capacity(p) +
          ' • ' +
          (p.gear || 'มือเปล่า') +
          ' • กระสุนเกม ' +
          p.ammo,
      )
      row('วงล้ออุปกรณ์', 'Q', () => {
        panel.close()
        wheel()
      })
      for (const n of equipment(p)) {
        row(
          n + ' +' + (p.mods[n] || 0) + ' • ' + (p.wears[n] ?? 100) + '%',
          p.gear === n ? 'เก็บ' : 'ถือ',
          () => {
            p.gear = p.gear === n ? '' : n
            equip()
          },
        )
        if (!loot.includes(n) && sale !== n)
          row('ย้าย ' + n, 'ฝากคลัง', () => {
            p.items.splice(p.items.indexOf(n), 1)
            p.stash.push(n)
            if (p.gear === n) p.gear = ''
          })
      }
      for (const n of p.stash)
        row(n, 'เบิก', () => {
          const error = acquire(p, n)
          if (error) return error
          p.stash.splice(p.stash.indexOf(n), 1)
        })
      info('สิ่งของ • ' + p.items.filter((n) => !equipment(p).includes(n)).join(' • '))
      for (const [n, value] of [
        ['ภาพวาด', 95],
        ['ไม้ฝึก', 150],
      ])
        if (p.items.includes(n) && sale !== n)
          row(n, 'ขาย ฿' + value, () => {
            p.money += value
            p.items.splice(p.items.indexOf(n), 1)
            if (p.gear === n) p.gear = ''
          })
    }
    if (index === 9) {
      info('โทรศัพท์ • เรียกเพื่อนร่วมสถาบันที่สนิทกันระดับเพื่อนขึ้นไป')
      const friends = Object.entries(p.npcRelationships || {}).filter(([id, state]) =>
        /^npc_[0-7]_[0-1]$/.test(id) && Number(state.relationship || 0) >= 45
      )
      if (!friends.length) info('ยังไม่มีรายชื่อเพื่อนที่สนิทพอ • ลองพูดคุยและเลือกคำตอบที่ดี')
      for (const [npcId, state] of friends) {
        const slot = Number(npcId.split('_')[2])
        const cityIndex = Number(npcId.split('_')[1])
        const name = npcNames[slot] || 'เพื่อนร่วมสถาบัน'
        row(name + ' • ' + state.relationship + '/100 • ' + (db.towns[cityIndex] || 'สถาบัน'), 'โทรเรียก', () => {
          void summonClassmate(npcId)
          return 'กำลังโทรเรียก ' + name
        })
      }
      info('ร้านทดลอง • เครดิตจำลอง ' + p.credits + ' ◆ • ไม่มีการเรียกเก็บเงินจริง')
      if (online) info('ทดสอบร้านพิเศษได้ในโหมดเล่นคนเดียว')
      else {
        if (!p.demo)
          row('แพ็กเริ่มต้น', 'รับ 500 ◆', () => {
            p.demo = true
            p.credits += 500
          })
        for (const [i, vip] of ['VIP', 'SuperVIP', 'HeadVIP'].entries())
          if (p.vip !== vip)
            row('ป้ายแชท ' + vip, (i + 1) * 50 + ' ◆', () => {
              const n = (i + 1) * 50
              if (p.credits < n) return 'เครดิตไม่พอ'
              p.credits -= n
              p.vip = vip
            })
        showroom(true)
        tokens.filter((n) => n !== 'ไม้ฝึก').forEach((n, i) => gearBuy(n, 40 + i * 15, true))
        if (!p.items.includes('แจ็กเก็ตแดงพิเศษ'))
          row('แจ็กเก็ตแดงพิเศษ + สกิล', '50 ◆', () => {
            if (p.credits < 50) return 'เครดิตไม่พอ'
            p.credits -= 50
            p.items.push('แจ็กเก็ตแดงพิเศษ', 'เสื้อแดง')
            p.uniform = 3
            p.power = Math.min(20, p.power + 1)
            replaceAvatar()
          })
      }
    }
    if (index === 10) shopPanel(rooms.inside || service)
    if (index === 11) rooms.railPanel(row, info, panel)
    if (index === 12 && admin) {
      info(account.user + ' • ' + account.role + ' • ใช้กับเซฟทดสอบออฟไลน์เท่านั้น')
      if (!rooms.active) {
        row('City Studio • GLB', 'แก้ไขเมือง', () => {
          panel.close()
          editor.start()
        })
        row('เงินทดสอบ', '+ ฿10,000', () => {
          p.money += 10000
        })
        row('วัสดุ • เกราะ • กระสุนเกม', 'รับไอเทม', () => {
          p.resources += 10
          p.armor = 100
          p.ammo += 100
        })
        for (const [k, [n]] of Object.entries(cars))
          row(n, 'สร้างรถ', () => {
            if (!p.owned.includes(k)) p.owned.push(k)
            return callCar(k)
          })
        for (const n of catalog) row(n, 'เพิ่มในกระเป๋า', () => acquire(p, n))
        places.forEach(([x, z], i) =>
          row(db.towns[i], 'วาร์ปทดสอบ', () => {
            cancel()
            release()
            p.open = Math.max(i, p.open)
            p.lastTown = i
            travel(x, z)
            panel.close()
          }),
        )
      }
      for (const a of roles(account))
        row(a.user + ' • ' + a.role, a.role === 'Admin' ? 'ถอดสิทธิ์' : 'ตั้ง Admin', () =>
          promote(account, a.id),
        )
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
        if (
          rooms.active ||
          city() > p.open ||
          !view.nearby.some((o) =>
            ['hub', 'college'].includes(o.type) || o.name === 'ห้าง' ? distance(o) < 23 : false,
          )
        )
          return 'ยึดได้ที่ห้าง สถาบัน หรือลานเกิด'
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
      info('MONSTER QUEST • แก๊งมนุษย์ 8 กลุ่ม • 4 Wave และบอสประจำกลุ่ม')
      if (monsterQuest) {
        const activeStage = getMonsterStage(monsterQuest.stageId)
        info('กำลังต่อสู้: ' + activeStage.faction + ' • ' + (monsterQuest.wave <= 4 ? 'Wave ' + monsterQuest.wave + '/4' : 'BOSS'))
        row('ยกเลิก Monster Quest', 'ยกเลิก', () => {
          clear(foes)
          monsterQuest = null
          return 'ยกเลิกภารกิจแก๊งแล้ว'
        })
      } else {
        for (const stage of MONSTER_STAGES) {
          const unlocked = stage.order <= p.monsterProgress.unlockedStage
          const completed = p.monsterProgress.completed.includes(stage.id)
          row(stage.order + '. ' + stage.faction + (completed ? ' ✓' : ''), unlocked ? 'เริ่ม' : 'ล็อก', () => {
            if (!unlocked) return 'ต้องผ่านด่านก่อนหน้า'
            startMonsterQuest(stage.id)
          })
          info(stage.district + ' • บอส: ' + stage.boss.name)
        }
      }    }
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
              if (a.info.sale === 'ไม้ฝึก' && slots(p) >= capacity(p)) return 'ไม่มีช่องว่าง'
              if (p.money < 100 || buy) return 'เงินไม่พอหรือกำลังรอรายการ'
              buy = id
              item = a.info.sale
              a.order = a.info.sale
              setTimeout(() => (buy = ''), 2500)
              return 'ส่งคำขอแล้ว'
            })
      }
    }
    if (match || job || quest) row('กิจกรรมปัจจุบัน', 'ยกเลิก', cancel)
  }
  window.addEventListener('pagehide', saveGame)
  return {
    tick(dt) {
      if (editor.active) {
        editor.tick(t)
        return
      }
      const pause = (panel.open || $('wheel').open || $('chat').open || $('npcDialog').open) && !net
      if (pause) {
        audio.update(p.mute, 0, false, false)
        return
      }
      t += dt
      p.minutes += dt * 2
      const bell = floor(p.minutes / 60)
      if (bell !== p.lastBell) {
        if (bell === p.lastBell + 1 && lesson(p.lastBell * 60) >= 0 && p.lastClass !== p.lastBell)
          p.conduct = Math.max(0, p.conduct - 2)
        p.lastBell = bell
      }
      if (t > weatherChange) {
        weatherChange = t + 90
        p.rain = Math.random() < 0.27
      }
      view.stream(p.x, p.z)
      equip()
      player.aura(until > t)
      if (until > t) p.sp = clamp(p.sp + dt * 12)
      if (pulse.visible) {
        if (specialUntil > t) pulse.scale.multiplyScalar(1 + dt * 1.55)
        else pulse.scale.multiplyScalar(1 + dt * 5)
        if (t - lastHit > (specialUntil > t ? 0.62 : 0.14)) {
          pulse.visible = false
          pulse.scale.setScalar(1)
          specialUntil = 0
        }
      }
      if (mist.visible) {
        mist.position.y += dt * (specialUntil > t ? 0.35 : 1)
        mist.visible = t - lastHit < (specialUntil > t ? 0.62 : 0.37)
        if (!mist.visible) mist.scale.setScalar(1)
      }
      if (rooms.active) {
        rooms.tick(dt, t, input())
        if (rooms.inside?.name.includes('ยิม')) {
          pose(player, t, 0, clamp((t - lastHit) * 2.6, 0, 1), didKick, style)
          if (t - lastHit > 0.68) p.sp = clamp(p.sp + dt * 11)
        }
        audio.update(p.mute, rooms.riding ? 15 : 0, rooms.riding, false)
      } else {
        motion(dt)
        updateAI(until > t ? dt * 0.82 : dt)
        progress(dt)
      }
      if (net && t - lastNet > 0.095) {
        lastNet = t
        net.send(netState())
      }
      if (t - lastSave > 5) {
        lastSave = t
        saveGame()
      }
      view.render(p.x, p.z, (p.minutes / 60) % 24, t, p.rain && !rooms.active, p.weatherType || null)
      if (t - lastUI > 0.083) {
        lastUI = t
        updateUI()
      }
    },
  }
}
