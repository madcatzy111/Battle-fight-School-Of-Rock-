import { clamp, loot, shop, combatXpNeeded, awardCombatXp } from './rules.js'
export const side = 80,
  edge = 10240
export const capacity = (p) => (p.items.includes('กระเป๋า') ? 8 : 4)
export const isMarine = (k) => k === 'boat' || k === 'jetski'
export const isSea = (key) => key === 'water' || key.startsWith('bridge')
export const isBike = (key) => ['thai_motorbike', 'police_bike', 'scooter', 'moped', 'racer', 'runner'].includes(key)
export const cars = {
  thai_bus: ['รถเมล์', 6900, 20, 'ดีเซล'],
  thai_pickup: ['สองแถว', 3500, 23, 'ดีเซล'],
  thai_motorbike: ['วินมอเตอร์ไซค์', 730, 17, '91'],
  police_bike: ['มอเตอร์ไซค์ตำรวจ', 2450, 35, '95'],
  school_bus: ['รถรับส่งนักเรียน', 8400, 22, 'ดีเซล'],
  sports_car: ['ออโรรา', 9620, 45, '95'],
  pickup_truck: ['ไทเกอร์', 3820, 30, 'ดีเซล'],
  boat: ['เรือคลอง', 1200, 19, '95'],
  jetski: ['สกู๊ตเตอร์น้ำ', 2100, 32, '95'],
  scooter: ['Soi 110', 0, 15, '91'],
  moped: ['Express 125', 850, 18, '91'],
  tuk: ['สามล้อธงชัย', 1250, 16, '91'],
  taxi: ['บางกอกมิเตอร์', 1800, 25, '95'],
  pickup: ['ภูผา 4×4', 2650, 29, 'ดีเซล'],
  racer: ['นาคิน R', 3800, 37, '95'],
  sedan: ['อัญชัน GT', 5200, 39, '95'],
  sport: ['รุ้งไฟ RS', 8900, 46, '95'],
  runner: ['มรกต X', 9900, 43, '95'],
  patrol: ['คราม V8', 11800, 48, 'ดีเซล'],
  police_car: ['รถตำรวจ', 12500, 42, '95'],
  ambulance: ['รถพยาบาล', 14500, 38, 'ดีเซล'],
  delivery_van: ['รถส่งพัสดุ', 5100, 29, 'ดีเซล'],
  tow_truck: ['รถยกและรถลาก', 10800, 26, 'ดีเซล'],
}
export const exclusive = ['runner', 'patrol']
export const tokens = ['ผลึกแสง', 'ไม้ฝึก', 'มีดพลังงาน', 'ดาบอรุณ', 'โนวา X', 'ดาวหาง R']
export const catalog = [...shop, ...tokens]
export const isRanged = (name) => shop.slice(0, 12).includes(name) || tokens.slice(-2).includes(name)

// Visual 3D models are authored in Blender 2.79 and stored in sor279.bin.
const WEAPON_MODELS = {
  Colt: 'weapon_pistol',
  'Glock 17': 'weapon_pistol',
  ลูกโม่: 'weapon_revolver',
  M4A1: 'weapon_rifle',
  M16: 'weapon_rifle',
  Shotgun: 'weapon_shotgun',
  'Combat Shotgun': 'weapon_shotgun',
  Uzi: 'weapon_smg',
  'Mini Uzi': 'weapon_smg',
  RPG: 'weapon_rpg',
  Minigun: 'weapon_minigun',
  Sniper: 'weapon_sniper',
  ไม้เบสบอล: 'weapon_bat',
  ระเบิด: 'weapon_grenade',
  ระเบิดขวด: 'weapon_molotov',
  ระเบิดแฟลช: 'weapon_grenade',
  สนับมือ: 'weapon_knuckles',
  'ผลึกแสง': 'weapon_crystal',
  ไม้ฝึก: 'weapon_bat',
  'มีดพลังงาน': 'weapon_knife',
  'กระบองช่าง': 'weapon_bat',
  'ค้อนช่างกล': 'weapon_hammer',
  'สนับมือเหล็ก': 'weapon_knuckles',
  'ดาบพลังงาน': 'weapon_energy_blade',
  'โซ่ช่างกล': 'weapon_chain',
  'ไม้คิว': 'weapon_staff',
  ดาบอรุณ: 'weapon_energy_blade',
  'โนวา X': 'weapon_energy_blade',
  'ดาวหาง R': 'weapon_energy_blade',
}
export function prop(name) {
  if (!name) return ''
  if (WEAPON_MODELS[name]) return WEAPON_MODELS[name]
  return { ขวด: 'weapon_molotov', 'ไม้หน้าสาม': 'weapon_bat', เก้าอี้: 'stool', ก้อนหิน: 'stone' }[name] || 'weapon_bat'
}
export function equipment(p) {
  return [...new Set(p.items.filter((n) => catalog.includes(n) || loot.includes(n)))]
}
export function slots(p) {
  return equipment(p).filter((n) => !loot.includes(n)).length
}
export function acquire(p, name) {
  if (p.items.includes(name)) return 'มีไอเทมแล้ว'
  if (!loot.includes(name) && slots(p) >= capacity(p)) return 'เต็มแล้ว • ฝากคลังหรือซื้อกระเป๋า'
  p.items.push(name)
  return ''
}
export function region(db, x, z) {
  const col = clamp(Math.floor((x + edge) / 256), 0, side - 1),
    row = clamp(Math.floor((z + edge) / 256), 0, side - 1)
  return db.zones[row * side + col]
}
export function ocean(db, x, z) {
  const [name, a, b] = region(db, x, z)
  if (!isSea(name)) return false
  if ((name === 'bridgeX' || name === 'bridgeCross') && Math.abs(z - b + 32) < 5.55) return false
  if ((name === 'bridgeZ' || name === 'bridgeCross') && Math.abs(x - a + 32) < 5.55) return false
  return true
}
export function gateAt(db, x, z) {
  const [name, a, b] = region(db, x, z)
  if (!isSea(name)) return null
  return db.gates.find(
    ([gx, gz, dir]) =>
      gx === a - 32 && gz === b - 32 && (dir === 1 ? Math.abs(z - gz) : Math.abs(x - gx)) < 6,
  )
}
export function contacts(p, db, i) {
  if (i > p.open || p.level < 1 + i) return []
  const [x, z] = db.sites[i]
  const entries = [
    ['AJ', 1.6, -4.3, 'อาจารย์อรุณ', 'ชิงตราสถาบัน'],
    ['MK', -2.1, 8, 'ครูมุก', 'เวทีชุมชน'],
    ['BK', -18, -23, 'ครูบอย', 'บททดสอบท้ายเกาะ'],
  ]
  return entries.flatMap(([id, dx, dz, name, title], index) => {
    const code = i + '-' + p.school + '-' + id
    if (
      index === 2 &&
      (!entries.slice(0, 2).every(([n]) => p.records.includes(i + '-' + p.school + '-' + n)) ||
        p.level < i + 2)
    )
      return []
    return [{ x: x + dx, z: z + dz, name, id, code, index, title, done: p.records.includes(code) }]
  })
}
export function migrate(p) {
  if (p.version !== 5) {
    p.lastTown = 0
    p.spawn = 0
    p.version = 5
    p.open = 0
    delete p.x
    delete p.z
    p.stash = p.stash || []
    p.training = p.combatLevel || 1
    p.practice = p.combatXp || 0
    p.hp = Math.min(p.hp, p.maxHp)
    if (p.home) {
      p.legacyHome = p.home
      p.home = 0
    }
    p.owned = Array.isArray(p.owned)
      ? p.owned.filter((k) => Object.hasOwn(cars, k))
      : p.garage
        ? ['scooter', 'taxi']
        : ['scooter']
    const extras = equipment(p)
      .filter((n) => !loot.includes(n))
      .slice(capacity(p))
    p.items = p.items.filter((n) => !extras.includes(n))
    p.stash.push(...extras)
    if (!p.items.includes(p.gear)) p.gear = ''
  }
  const defaults = {
    conduct: 100,
    lastBell: Math.floor(p.minutes / 60),
    jail: 0,
    red: 0,
    vip: '',
    rain: false,
    skin: 0,
    face: 0,
    style: 0,
    shoe: 0,
    warehouse: [],
    bank: 0,
    credits: 0,
    owned: ['scooter'],
    garageState: {},
    vehicle: 'scooter',
    stash: [],
    training: 1,
    practice: 0,
    furyXP: 0,
    ammo: 0,
    properties: {},
    open: 0,
    skill: 0,
    wears: {},
    mods: {},
    lastTown: 0,
  }
  for (const [k, v] of Object.entries(defaults)) p[k] ??= v
  return p
}
export function trainCost(p) {
  return combatXpNeeded(p.training)
}
export function practise(p, kick) {
  if (p.training >= 20) return 'ระดับฝึกสูงสุดแล้ว'
  if (p.sp < 5) return 'พักฟื้นสตามินา'
  p.sp -= 5
  p.furyXP++
  const levels = awardCombatXp(p, kick ? 4 : 3)
  p.training = p.combatLevel
  p.practice = p.combatXp
  if (levels) return 'ระดับฝึก ' + p.training
  return 'ฝึก ' + p.practice + ' / ' + trainCost(p)
}
export function frenzy(p) {
  return Math.max(p.boost || 0, p.furyXP >= 440 ? 20 : p.furyXP >= 140 ? 15 : 10)
}
export function hitPower(p, enemyLevel, kick) {
  const bonus =
    (p.gear ? 3 + Math.min(10, p.mods[p.gear] || 0) * 1.25 : 0) +
    (p.gear === 'ดาวหาง R' ? 3 : p.gear === 'โนวา X' ? 2 : 0)
  const gap = Math.max(0, enemyLevel - p.level - Math.floor(p.training / 5))
  return Math.max(
    1,
    Math.round(((kick ? 10 : 8) + p.training * 0.48 + p.power * 0.6 + bonus) / (1 + gap * 1.24)),
  )
}
export function stationName(db, i, j) {
  return db.towns[i] + ' • ' + ['กลางเมือง', 'ตลาดเหนือ', 'สวนตะวันออก', 'ศูนย์กีฬา'][j]
}
export function route(db, town, station, target, express, open) {
  if (express) {
    if (station !== 0 || Math.abs(target - town) !== 1 || !db.rail[target]) return null
    const path = db.express[Math.min(town, target)].slice()
    if (target < town) path.reverse()
    if (target > open) {
      const [x, z] = path[0],
        [a, b] = path[1],
        k = Math.min(48 / Math.hypot(a - x, b - z), 1)
      return {
        town,
        station: 0,
        points: [
          [x, z],
          [x + (a - x) * k, z + (b - z) * k],
          [x, z],
        ],
        locked: true,
      }
    }
    return { town: target, station: 0, points: path }
  }
  const next = (station + 1) % 4
  return { town, station: next, points: [db.rail[town][station], db.rail[town][next]] }
}
export function refill(state, key, type, amount, p) {
  const units = Math.min(100 - state.fuel, Math.floor(amount / 4)),
    cost = Math.ceil(units * 4)
  if (units <= 0 || !Number.isFinite(cost) || p.money < cost) return 'ยอดไม่ถูกต้องหรือน้ำมันเต็ม'
  state.fuel += units
  p.money -= cost
  if (cars[key][3] !== type) state.fault = true
  return state.fault ? 'รถเสีย • ต้องซ่อม' : 'เติมแล้ว ฿' + cost
}
