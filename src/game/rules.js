export const courses = ['ซ่อมรถ', 'ซ่อมบำรุง', 'ประดิษฐ์ DIY']
export const story = ['เสียงกลองริมคลอง', 'เครื่องยนต์คืนสนาม', 'โคมแดงหลังเลิกเรียน', 'ป้ายสุดท้ายบูรพา']
export const jobs = [
  'ส่งอาหาร',
  'ส่งพิซซ่า',
  'ส่งพัสดุ',
  'ตัดไม้',
  'เกษตร',
  'วาดรูป',
  'ขนส่งทางไกล',
  'เข้าเวรอู่',
  'ขุดแร่',
  'เก็บผลไม้',
  'ปลูกผัก',
]
export const loot = ['ไม้หน้าสาม', 'ขวด', 'เก้าอี้', 'ก้อนหิน']
export const shop = [
  'Colt',
  'Glock 17',
  'ลูกโม่',
  'M4A1',
  'M16',
  'Shotgun',
  'Combat Shotgun',
  'Uzi',
  'Mini Uzi',
  'RPG',
  'Minigun',
  'Sniper',
  'ไม้เบสบอล',
  'ระเบิด',
  'ระเบิดขวด',
  'ระเบิดแฟลช',
  'สนับมือ',
]
export const foods = [
  ['ข้าวกะเพรา', 45, 'food'],
  ['น้ำเย็น', 12, 'water'],
  ['ยาฟื้นพลัง', 60, 'hp'],
  ['พักผ่อน', 35, 'rest'],
]
export const minLevel = [1, 2, 3, 2, 3, 4, 1, 4]
export const MAX_COMBAT_LEVEL = 20
export const combatXpNeeded = (level) =>
  level >= MAX_COMBAT_LEVEL ? 0 : Math.floor(65 + level * 28 + level * level * 3)
export function awardCombatXp(p, amount) {
  p.combatLevel = clamp(Math.floor(p.combatLevel || 1), 1, MAX_COMBAT_LEVEL)
  p.combatXp = Math.max(0, Math.floor(p.combatXp || 0))
  if (p.combatLevel >= MAX_COMBAT_LEVEL || !Number.isFinite(amount) || amount <= 0) return 0
  p.combatXp += Math.floor(amount)
  let levels = 0
  while (p.combatLevel < MAX_COMBAT_LEVEL && p.combatXp >= combatXpNeeded(p.combatLevel)) {
    p.combatXp -= combatXpNeeded(p.combatLevel)
    p.combatLevel++
    p.maxHp = 220 + (p.combatLevel - 1) * 12
    p.hp = Math.min(p.maxHp, (p.hp || 0) + 20)
    levels++
  }
  if (p.combatLevel >= MAX_COMBAT_LEVEL) p.combatXp = 0
  return levels
}
export function combatDamage(attackerLevel, defenderLevel, baseDamage) {
  const difference = clamp((attackerLevel || 1) - (defenderLevel || 1), -6, 8)
  const multiplier = difference >= 0 ? 1 + difference * 0.08 : Math.max(0.14, 1 + difference * 0.16)
  return Math.max(1, Math.round(baseDamage * multiplier))
}
export const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(v, max))
export function lesson(minutes) {
  const day = Math.floor(minutes / 1440),
    hour = Math.floor(minutes / 60) % 24
  if (hour < 8 || hour >= 13) return -1
  // Shuffle a fresh deck each morning, covering all three subjects before repeats.
  const seed = Math.imul(day + 31337, 2654435761) >>> 0
  return ((seed % 3) + (hour - 8) * (1 + ((seed >>> 5) & 1))) % 3
}
export function initial(profile) {
  return {
    ...profile,
    level: 1,
    xp: 0,
    money: 650,
    maxHp: 220,
    hp: 220,
    combatLevel: 1,
    combatXp: 0,
    lastTrainingHour: -1,
    sp: 100,
    food: 90,
    water: 95,
    rest: 100,
    skills: [0, 0, 0],
    cap: false,
    bag: false,
    items: [],
    gear: '',
    power: 0,
    minutes: 480,
    armor: 0,
    lastClass: -1,
    crew: '',
    land: {},
    outfit: 0,
    uniform: 0,
    wear: 100,
    rideStyle: 0,
    finish: 0,
    records: [],
    garage: false,
    home: 0,
    decor: 0,
    resources: 0,
    condition: 100,
  }
}
export function gain(p, xp, money) {
  p.money += money
  p.xp += xp
  while (p.xp >= p.level * 100) {
    p.xp -= p.level * 100
    p.level++
    p.hp = p.maxHp || 100
  }
}
export function attend(p) {
  const i = lesson(p.minutes),
    slot = Math.floor(p.minutes / 60)
  if (i < 0) return 'เวลาเรียน 08.00–13.00 น.'
  if (p.lastClass === slot) return 'เรียนคาบนี้แล้ว'
  p.lastClass = slot
  p.skills[i]++
  gain(p, 35, 35)
  return courses[i] + ' +1  •  EXP +35'
}
export function validState(v) {
  return (
    v &&
    typeof v.name === 'string' &&
    v.name.length <= 18 &&
    Number.isInteger(v.school) &&
    v.school >= 0 &&
    v.school < 4 &&
    [v.x, v.z, v.angle, v.hp, v.speed, v.attack].every(Number.isFinite) &&
    Math.max(Math.abs(v.x), Math.abs(v.z)) <= 10240 &&
    v.hp >= 0 &&
    v.hp <= 500 &&
    typeof v.crew === 'string' &&
    v.crew.length <= 14 &&
    [0, 1, 2, 3].includes(v.mode)
  )
}
export function canDuel(a, b) {
  if (a.mode !== b.mode || a.mode === 3) return false
  if (a.mode === 2) return a.team !== b.team
  if (a.mode === 1) return true
  return a.school !== b.school && (!a.crew || a.crew !== b.crew)
}

export const monsterArchetypes = [
  {
    id:'street-drunk', name:'ขี้เมาข้างถนน', bossName:'ราชาขี้เมาริมคลอง',
    color:'#8b6546', skin:3, face:2, style:0, shoe:1, scale:.96,
    hpScale:1.02, damageScale:.92, rewardXp:20, rewardCash:14,
    look:{skin:3,face:2,style:0,shoe:1}
  },
  {
    id:'bottle-collector', name:'คนเก็บขวด', bossName:'เจ้าพ่อรถเข็น',
    color:'#607b58', skin:2, face:0, style:1, shoe:2, scale:.94,
    hpScale:.94, damageScale:.88, rewardXp:18, rewardCash:18,
    look:{skin:2,face:0,style:1,shoe:2,bag:true}
  },
  {
    id:'madman', name:'คนบ้า', bossName:'คนบ้าคลั่งแห่งตลาดเก่า',
    color:'#9c493d', skin:4, face:1, style:2, shoe:0, scale:1.02,
    hpScale:1.18, damageScale:1.18, rewardXp:30, rewardCash:22,
    look:{skin:4,face:1,style:2,shoe:0,studs:true}
  },
  {
    id:'drunken-boxer', name:'ไอ้หนุ่มหมัดเมา', bossName:'จอมหมัดเมา',
    color:'#b16e3c', skin:2, face:0, style:0, shoe:1, scale:1.06,
    hpScale:1.34, damageScale:1.42, rewardXp:42, rewardCash:34,
    look:{skin:2,face:0,style:0,shoe:1,chain:true,watch:true}
  },
  {
    id:'street-gang', name:'แก๊งเด็กทรงเอ', bossName:'หัวหน้าแก๊งเด็กทรงเอ',
    color:'#293e5c', skin:1, face:2, style:2, shoe:3, scale:1.03,
    hpScale:1.48, damageScale:1.32, rewardXp:48, rewardCash:42,
    look:{skin:1,face:2,style:2,shoe:3,glasses:true,chain:true,headset:true}
  },
  {
    id:'gang-boss', name:'หัวหน้าแก๊งใหญ่', bossName:'เจ้าพ่อริเวอร์ไซด์',
    color:'#202c43', skin:3, face:1, style:2, shoe:3, scale:1.2,
    hpScale:2.15, damageScale:1.62, rewardXp:110, rewardCash:125,
    look:{skin:3,face:1,style:2,shoe:3,glasses:true,chain:true,watch:true}
  }
]
export function monsterForWave(wave, town=0, storyIndex=0) {
  if (wave >= 5) return storyIndex >= 3 ? monsterArchetypes[5] : monsterArchetypes[(Math.max(0,town) + Math.max(0,storyIndex)) % 5]
  const index = (Math.max(1,wave)-1 + Math.max(0,town)*2 + Math.max(0,storyIndex)) % 5
  return monsterArchetypes[index]
}
