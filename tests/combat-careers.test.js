import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceCombo,
  comboDamage,
  criticalDamage,
  isCriticalCombo,
  comboRank,
  resolveCombo,
  specialMove,
  WEAPON_PROFILES,
  ENEMY_ARCHETYPES,
} from '../src/game/combat.js'
import {
  CAREER_JOBS,
  CAREER_BY_ID,
  careerCategoryLabel,
  careerPayout,
} from '../src/game/careers.js'

test('combo chain advances through eight different moves and ranks up', () => {
  let state = { chain: 0, lastAt: -Infinity, rank: 'D', lastMove: '', totalHits: 0 }
  const names = []
  for (let hit = 0; hit < 8; hit++) {
    state = advanceCombo(state, hit * 0.22, { kick: false, weapon: '', airborne: hit === 5 })
    names.push(state.lastMove)
  }
  assert.equal(state.chain, 8)
  assert.equal(state.rank, 'A')
  assert.equal(new Set(names).size, 8)
  assert.equal(comboRank(16), 'SS')
  assert.equal(comboRank(24), 'SSS')
})

test('combo window resets after a pause and kick chain has its own move deck', () => {
  const first = advanceCombo({ chain: 7, lastAt: 1, rank: 'A', lastMove: '', totalHits: 7 }, 5, { kick: true })
  assert.equal(first.chain, 1)
  assert.equal(first.move.id, 'low-kick')
  assert.equal(first.move.pose >= 5, true)
})

test('weapon profiles and airborne combo scale damage', () => {
  assert.equal(WEAPON_PROFILES['ดาบอรุณ'].kind, 'energy')
  const normal = resolveCombo({ chain: 4, weapon: 'ไม้เบสบอล' })
  const airborne = resolveCombo({ chain: 4, weapon: 'ไม้เบสบอล', airborne: true })
  assert.ok(airborne.damageMultiplier > normal.damageMultiplier)
  assert.ok(comboDamage(20, airborne) > comboDamage(20, normal))
})

test('breaker and ultimate unlock at their fury thresholds', () => {
  assert.equal(specialMove(64), null)
  assert.equal(specialMove(65).id, 'breaker')
  assert.equal(specialMove(99).cost, 65)
  assert.equal(specialMove(100).id, 'raging-rocker')
})

test('career catalogue contains legal and illegal multi-stage jobs', () => {
  assert.equal(CAREER_JOBS.length, 17)
  assert.equal(CAREER_BY_ID[11].mode, 'taxi')
  assert.equal(CAREER_BY_ID[13].category, 'illegal')
  assert.equal(CAREER_BY_ID[15].mode, 'heist')
  assert.equal(CAREER_BY_ID[12].mode, 'fishing')
  assert.match(careerCategoryLabel('illegal'), /งานดำ/)
})

test('career rewards scale by completed work cycles', () => {
  const job = CAREER_BY_ID[3]
  const one = careerPayout(job, 1)
  const three = careerPayout(job, 3)
  assert.equal(three.xp, one.xp * 3)
  assert.equal(three.cash, one.cash * 3)
})

test('new monster and gang archetypes have valid progression data', () => {
  assert.ok(ENEMY_ARCHETYPES.some((enemy) => enemy.id === 'mutant-hound'))
  assert.ok(ENEMY_ARCHETYPES.every((enemy) => enemy.hp > 0 && enemy.level >= 1))
})

test('combo milestones trigger visible critical hits and stronger damage', () => {
  assert.equal(isCriticalCombo(4, 'uppercut'), false)
  assert.equal(isCriticalCombo(5, 'roundhouse'), true)
  assert.equal(isCriticalCombo(8, 'finisher'), true)
  assert.ok(criticalDamage(100, true) > criticalDamage(100, false))
  assert.equal(criticalDamage(100, true), 142)
})
