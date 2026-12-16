// Engine-neutral combat data and calculations. No Three.js or DOM dependencies.
export const COMBO_MOVES = Object.freeze([
  { id: 'jab', name: 'Jab', pose: 1, multiplier: 1, stun: 0.2, fury: 4 },
  { id: 'cross', name: 'Cross', pose: 2, multiplier: 1.08, stun: 0.24, fury: 4 },
  { id: 'hook', name: 'Hook', pose: 3, multiplier: 1.18, stun: 0.32, fury: 5 },
  { id: 'uppercut', name: 'Uppercut', pose: 4, multiplier: 1.32, stun: 0.48, fury: 6 },
  { id: 'roundhouse', name: 'Roundhouse', pose: 5, multiplier: 1.48, stun: 0.42, fury: 6 },
  { id: 'air-kick', name: 'Air Kick', pose: 6, multiplier: 1.68, stun: 0.5, fury: 7 },
  { id: 'slide-kick', name: 'Slide Kick', pose: 7, multiplier: 1.92, stun: 0.58, fury: 8 },
  { id: 'finisher', name: 'Finisher', pose: 8, multiplier: 2.28, stun: 0.78, fury: 10 },
])

export const KICK_MOVES = Object.freeze([
  { id: 'low-kick', name: 'Low Kick', pose: 5, multiplier: 1.08, stun: 0.23, fury: 5 },
  { id: 'front-kick', name: 'Front Kick', pose: 6, multiplier: 1.2, stun: 0.28, fury: 5 },
  { id: 'knee-strike', name: 'Knee Strike', pose: 7, multiplier: 1.38, stun: 0.36, fury: 6 },
  { id: 'roundhouse-kick', name: 'Roundhouse Kick', pose: 8, multiplier: 1.58, stun: 0.52, fury: 7 },
])

export const WEAPON_PROFILES = Object.freeze({
  Colt: { kind: 'ranged', multiplier: 1, reach: 11, durability: 1 },
  'Glock 17': { kind: 'ranged', multiplier: 1.02, reach: 11, durability: 1 },
  ลูกโม่: { kind: 'ranged', multiplier: 1.16, reach: 12, durability: 1 },
  M4A1: { kind: 'ranged', multiplier: 1.12, reach: 15, durability: 1 },
  M16: { kind: 'ranged', multiplier: 1.1, reach: 15, durability: 1 },
  Shotgun: { kind: 'ranged', multiplier: 1.42, reach: 8, durability: 1 },
  'Combat Shotgun': { kind: 'ranged', multiplier: 1.5, reach: 8, durability: 1 },
  Uzi: { kind: 'ranged', multiplier: 0.92, reach: 10, durability: 1 },
  'Mini Uzi': { kind: 'ranged', multiplier: 0.9, reach: 10, durability: 1 },
  RPG: { kind: 'special', multiplier: 2.1, reach: 14, durability: 1 },
  Minigun: { kind: 'ranged', multiplier: 1.25, reach: 13, durability: 1 },
  Sniper: { kind: 'ranged', multiplier: 1.8, reach: 20, durability: 1 },
  'ไม้เบสบอล': { kind: 'melee', multiplier: 1.34, reach: 3.4, durability: 1 },
  'กระบองช่าง': { kind: 'melee', multiplier: 1.42, reach: 3.2, durability: 1 },
  'ค้อนช่างกล': { kind: 'melee', multiplier: 1.62, reach: 2.9, durability: 1 },
  'สนับมือ': { kind: 'melee', multiplier: 1.22, reach: 2.6, durability: 1 },
  'สนับมือเหล็ก': { kind: 'melee', multiplier: 1.38, reach: 2.8, durability: 1 },
  'ดาบพลังงาน': { kind: 'energy', multiplier: 1.85, reach: 3.8, durability: 1 },
  'ดาบอรุณ': { kind: 'energy', multiplier: 2, reach: 4, durability: 1 },
  'มีดพลังงาน': { kind: 'energy', multiplier: 1.55, reach: 3, durability: 1 },
  'โซ่ช่างกล': { kind: 'melee', multiplier: 1.48, reach: 4.2, durability: 1 },
  'ไม้คิว': { kind: 'melee', multiplier: 1.16, reach: 3.1, durability: 1 },
  'ผลึกแสง': { kind: 'energy', multiplier: 1.72, reach: 4.5, durability: 1 },
  'โนวา X': { kind: 'energy', multiplier: 2.2, reach: 4.5, durability: 1 },
  'ดาวหาง R': { kind: 'energy', multiplier: 2.35, reach: 5, durability: 1 },
})

export const SPECIAL_MOVES = Object.freeze([
  { id: 'breaker', name: 'Breaker Impact', cost: 65, multiplier: 2.7, radius: 5.5, stun: 0.9 },
  { id: 'raging-rocker', name: 'Raging Rocker', cost: 100, multiplier: 4.6, radius: 8.2, stun: 1.35 },
])

export const ENEMY_ARCHETYPES = Object.freeze([
  { id: 'street-rival', name: 'นักเลงข้างถนน', hp: 110, level: 1, color: '#a4343b', xp: 16, cash: 28 },
  { id: 'gang-enforcer', name: 'การ์ดแก๊ง', hp: 175, level: 3, color: '#392b43', xp: 28, cash: 55 },
  { id: 'warehouse-guard', name: 'ยามโกดัง', hp: 145, level: 2, color: '#495c6e', xp: 22, cash: 42 },
  { id: 'boss-rocker', name: 'หัวหน้าแก๊ง', hp: 360, level: 6, color: '#291c35', xp: 85, cash: 180 },
  { id: 'mutant-hound', name: 'อสูรเฝ้าเขต', hp: 230, level: 5, color: '#53643c', xp: 58, cash: 105 },
])

export function comboRank(chain = 0) {
  if (chain >= 24) return 'SSS'
  if (chain >= 16) return 'SS'
  if (chain >= 10) return 'S'
  if (chain >= 7) return 'A'
  if (chain >= 5) return 'B'
  if (chain >= 3) return 'C'
  return 'D'
}

export function resolveCombo({ chain = 1, kick = false, weapon = '', airborne = false } = {}) {
  const safeChain = Math.max(1, Math.floor(Number(chain) || 1))
  const profile = WEAPON_PROFILES[weapon] || { kind: 'unarmed', multiplier: 1, reach: 2.65 }
  const deck = kick ? KICK_MOVES : COMBO_MOVES
  const move = deck[(safeChain - 1) % deck.length]
  const chainBonus = Math.min(0.42, Math.max(0, safeChain - 1) * 0.055)
  const airBonus = airborne ? 1.22 : 1
  const weaponBonus = profile.multiplier
  return {
    ...move,
    chain: safeChain,
    rank: comboRank(safeChain),
    weaponKind: profile.kind,
    reach: profile.reach,
    damageMultiplier: Number((move.multiplier * (1 + chainBonus) * airBonus * weaponBonus).toFixed(3)),
    furyGain: move.fury + Math.min(8, Math.floor(safeChain / 3)),
  }
}

export function comboDamage(baseDamage, move) {
  return Math.max(1, Math.round(Math.max(0, Number(baseDamage) || 0) * (move?.damageMultiplier || 1)))
}

export function specialMove(fury = 0) {
  return [...SPECIAL_MOVES].reverse().find((move) => fury >= move.cost) || null
}

export function createCombatState() {
  return { chain: 0, lastAt: -Infinity, rank: 'D', lastMove: '', totalHits: 0 }
}

export function advanceCombo(state, now, { window = 3.6, kick = false, weapon = '', airborne = false } = {}) {
  const chain = now - state.lastAt > window ? 1 : state.chain + 1
  const move = resolveCombo({ chain, kick, weapon, airborne })
  return {
    ...state,
    chain,
    lastAt: now,
    rank: move.rank,
    lastMove: move.name,
    totalHits: state.totalHits + 1,
    move,
  }
}

export function criticalDamage(baseDamage, critical = false) {
  const base = Math.max(0, Number(baseDamage) || 0)
  return Math.max(1, Math.round(base * (critical ? 1.42 : 1)))
}

export function isCriticalCombo(chain, moveId = '') {
  const count = Math.max(0, Math.floor(Number(chain) || 0))
  return count >= 5 && (count % 5 === 0 || moveId === 'finisher')
}
