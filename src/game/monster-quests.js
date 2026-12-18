// Human gang factions for the separate Monster side-quest arcade mode.
// Each stage has four regular waves followed by its own faction boss.
export const MONSTER_WAVES_PER_STAGE = 4

export const MONSTER_STAGES = Object.freeze([
  {
    id: 'street-thugs',
    order: 1,
    faction: 'แก๊งนักเลงข้างถนน',
    district: 'Riverside City • เขตตลาดเก่า',
    description: 'แก๊งรีดไถคนในตลาดและไล่ทำร้ายผู้ค้ารายย่อย',
    clue: 'พบรายชื่อผู้รับเงินที่เชื่อมโยงไปยังแก๊งเด็กแว้น',
    waves: [
      { enemies: ['street-thug', 'street-thug'], hpScale: 1 },
      { enemies: ['street-thug', 'lookout', 'street-thug'], hpScale: 1.05 },
      { enemies: ['street-thug', 'enforcer', 'lookout'], hpScale: 1.1 },
      { enemies: ['enforcer', 'street-thug', 'enforcer', 'lookout'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-kla', name: 'กล้า • เจ้าถิ่นตลาดเก่า', archetype: 'gang-leader', hp: 420, level: 4 },
  },
  {
    id: 'street-racers',
    order: 2,
    faction: 'แก๊งเด็กแว้นสายคลอง',
    district: 'ถนนเลียบคลอง',
    description: 'กลุ่มนักแข่งเถื่อนใช้รถปิดถนนและข่มขู่ชาวบ้าน',
    clue: 'ได้แผนที่เส้นทางส่งของลับไปยังอู่เถื่อน',
    waves: [
      { enemies: ['street-racer', 'street-racer'], hpScale: 1 },
      { enemies: ['street-racer', 'spotter', 'street-racer'], hpScale: 1.05 },
      { enemies: ['street-racer', 'racer-enforcer', 'spotter'], hpScale: 1.1 },
      { enemies: ['racer-enforcer', 'street-racer', 'racer-enforcer'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-ice', name: 'ไอซ์ • ราชาเด็กแว้น', archetype: 'racer-captain', hp: 470, level: 5 },
  },
  {
    id: 'garage-gang',
    order: 3,
    faction: 'แก๊งช่างเถื่อน',
    district: 'ย่านอู่ซ่อมรถตะวันตก',
    description: 'กลุ่มช่างรับจ้างทวงหนี้และคุมอู่ผิดกฎหมาย',
    clue: 'ใบสั่งงานเผยชื่อผู้ว่าจ้างจากท่าเรือ',
    waves: [
      { enemies: ['garage-thug', 'garage-thug'], hpScale: 1 },
      { enemies: ['garage-thug', 'wrench-fighter', 'garage-thug'], hpScale: 1.05 },
      { enemies: ['wrench-fighter', 'garage-guard', 'garage-thug'], hpScale: 1.1 },
      { enemies: ['garage-guard', 'wrench-fighter', 'garage-guard'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-chang-yai', name: 'ช่างใหญ่ • เจ้าของอู่เถื่อน', archetype: 'garage-boss', hp: 520, level: 6 },
  },
  {
    id: 'market-gang',
    order: 4,
    faction: 'แก๊งคุมแผงตลาดกลางคืน',
    district: 'ตลาดกลางคืน',
    description: 'กลุ่มเก็บค่าคุ้มครองและใช้คนเฝ้าทางเข้าออก',
    clue: 'สมุดบัญชีมีตราประทับบริษัทบังหน้า',
    waves: [
      { enemies: ['market-collector', 'market-collector'], hpScale: 1 },
      { enemies: ['market-collector', 'market-lookout', 'market-collector'], hpScale: 1.05 },
      { enemies: ['market-guard', 'market-collector', 'market-lookout'], hpScale: 1.1 },
      { enemies: ['market-guard', 'market-guard', 'market-collector'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-tee', name: 'ตี๋ • เจ้าพ่อแผงตลาด', archetype: 'market-boss', hp: 560, level: 7 },
  },
  {
    id: 'harbor-smugglers',
    order: 5,
    faction: 'แก๊งขนของท่าเรือ',
    district: 'Fishing Jerry • ท่าเรือเก่า',
    description: 'กลุ่มลักลอบขนสินค้าผิดกฎหมายและใช้แรงงานข่มขู่',
    clue: 'เอกสารขนส่งเชื่อมไปยังเครือข่ายมาเฟีย',
    waves: [
      { enemies: ['dock-thug', 'dock-thug'], hpScale: 1 },
      { enemies: ['dock-thug', 'dock-lookout', 'dock-thug'], hpScale: 1.05 },
      { enemies: ['dock-enforcer', 'dock-thug', 'dock-lookout'], hpScale: 1.1 },
      { enemies: ['dock-enforcer', 'dock-enforcer', 'dock-thug'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-yod', name: 'ยอด • หัวหน้าท่าเรือ', archetype: 'dock-boss', hp: 610, level: 8 },
  },
  {
    id: 'biker-mafia',
    order: 6,
    faction: 'แก๊งไบค์เกอร์มาเฟีย',
    district: 'Western City • โกดังร้าง',
    description: 'แก๊งอิทธิพลใช้โกดังเป็นฐานพักคนและเก็บของ',
    clue: 'พบรายชื่อผู้สนับสนุนที่สั่งการจากเขตเมืองชั้นใน',
    waves: [
      { enemies: ['biker', 'biker'], hpScale: 1 },
      { enemies: ['biker', 'mafia-guard', 'biker'], hpScale: 1.05 },
      { enemies: ['mafia-guard', 'biker', 'mafia-lookout'], hpScale: 1.1 },
      { enemies: ['mafia-guard', 'mafia-guard', 'biker'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-vad', name: 'วาด • หัวหน้าไบค์เกอร์', archetype: 'biker-boss', hp: 680, level: 9 },
  },
  {
    id: 'city-mafia',
    order: 7,
    faction: 'องค์กรมาเฟียเมืองชั้นใน',
    district: 'Chinatown • เขตธุรกิจ',
    description: 'องค์กรอาชญากรรมใช้ธุรกิจบังหน้าและจ้างมือคุ้มกัน',
    clue: 'หลักฐานชี้ไปยังผู้จัดการแข่งขันใต้ดิน',
    waves: [
      { enemies: ['mafia-guard', 'mafia-guard'], hpScale: 1 },
      { enemies: ['mafia-guard', 'mafia-enforcer', 'mafia-lookout'], hpScale: 1.05 },
      { enemies: ['mafia-enforcer', 'mafia-guard', 'mafia-enforcer'], hpScale: 1.1 },
      { enemies: ['mafia-enforcer', 'mafia-enforcer', 'mafia-lookout', 'mafia-guard'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-chen', name: 'เฉิน • ผู้คุมเครือข่ายมาเฟีย', archetype: 'mafia-boss', hp: 760, level: 10 },
  },
  {
    id: 'underground-syndicate',
    order: 8,
    faction: 'สมาคมนักสู้ใต้ดิน',
    district: 'สนามประลองลับ',
    description: 'เครือข่ายผู้จัดการต่อสู้เถื่อนรวบรวมนักสู้จากทุกเขต',
    clue: 'เปิดโปงเครือข่ายและปิดคดีแก๊งอาชญากรรมทั้งเมือง',
    waves: [
      { enemies: ['underground-fighter', 'underground-fighter'], hpScale: 1 },
      { enemies: ['underground-fighter', 'veteran-fighter', 'underground-fighter'], hpScale: 1.05 },
      { enemies: ['veteran-fighter', 'underground-enforcer', 'veteran-fighter'], hpScale: 1.1 },
      { enemies: ['underground-enforcer', 'veteran-fighter', 'underground-enforcer', 'veteran-fighter'], hpScale: 1.15 },
    ],
    boss: { id: 'boss-black-king', name: 'แบล็คคิง • แชมป์สังเวียนใต้ดิน', archetype: 'arena-champion', hp: 900, level: 12 },
  },
])

export const MONSTER_ENEMY_TYPES = Object.freeze({
  'street-thug': { name: 'นักเลงข้างถนน', hp: 92, level: 1, color: '#9c3e42', role: 'brawler' },
  lookout: { name: 'คนเฝ้าต้นทาง', hp: 76, level: 1, color: '#80614a', role: 'scout' },
  enforcer: { name: 'มือหนักประจำแก๊ง', hp: 148, level: 2, color: '#493448', role: 'heavy' },
  'street-racer': { name: 'เด็กแว้น', hp: 96, level: 2, color: '#a64b32', role: 'brawler' },
  spotter: { name: 'คนดูทาง', hp: 78, level: 2, color: '#6b7351', role: 'scout' },
  'racer-enforcer': { name: 'นักแข่งสายบวก', hp: 156, level: 3, color: '#52394a', role: 'heavy' },
  'garage-thug': { name: 'ช่างเถื่อน', hp: 108, level: 3, color: '#3e6470', role: 'brawler' },
  'wrench-fighter': { name: 'นักสู้ประแจ', hp: 138, level: 3, color: '#78623b', role: 'weapon' },
  'garage-guard': { name: 'การ์ดอู่เถื่อน', hp: 168, level: 4, color: '#394b55', role: 'heavy' },
  'market-collector': { name: 'คนเก็บค่าคุ้มครอง', hp: 112, level: 4, color: '#76504c', role: 'brawler' },
  'market-lookout': { name: 'คนเฝ้าตลาด', hp: 86, level: 4, color: '#69744d', role: 'scout' },
  'market-guard': { name: 'การ์ดตลาดกลางคืน', hp: 176, level: 5, color: '#3b4657', role: 'heavy' },
  'dock-thug': { name: 'นักเลงท่าเรือ', hp: 126, level: 5, color: '#3c6670', role: 'brawler' },
  'dock-lookout': { name: 'คนเฝ้าโกดังท่าเรือ', hp: 94, level: 5, color: '#82714b', role: 'scout' },
  'dock-enforcer': { name: 'มือคุมโกดัง', hp: 190, level: 6, color: '#39424d', role: 'heavy' },
  biker: { name: 'ไบค์เกอร์', hp: 142, level: 6, color: '#38343e', role: 'brawler' },
  'mafia-guard': { name: 'การ์ดมาเฟีย', hp: 190, level: 7, color: '#34404e', role: 'heavy' },
  'mafia-lookout': { name: 'สายข่าวมาเฟีย', hp: 105, level: 7, color: '#6b5c4c', role: 'scout' },
  'mafia-enforcer': { name: 'มือขวาแก๊งมาเฟีย', hp: 220, level: 8, color: '#392d3c', role: 'heavy' },
  'underground-fighter': { name: 'นักสู้สังเวียนเถื่อน', hp: 178, level: 9, color: '#573e42', role: 'fighter' },
  'veteran-fighter': { name: 'นักสู้รุ่นเก๋า', hp: 218, level: 10, color: '#3b4653', role: 'fighter' },
  'underground-enforcer': { name: 'การ์ดสนามประลอง', hp: 248, level: 11, color: '#322b3b', role: 'heavy' },
})

export function getMonsterStage(stageId) {
  return MONSTER_STAGES.find((stage) => stage.id === stageId || stage.order === stageId) || null
}

export function getMonsterWave(stageId, waveNumber) {
  const stage = getMonsterStage(stageId)
  if (!stage || !Number.isInteger(waveNumber) || waveNumber < 1 || waveNumber > MONSTER_WAVES_PER_STAGE) return null
  return stage.waves[waveNumber - 1]
}

export function getMonsterBoss(stageId) {
  return getMonsterStage(stageId)?.boss || null
}
