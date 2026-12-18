import test from 'node:test'
import assert from 'node:assert/strict'
import { allyCombatProfile, allyCanAttack, allyCanHeal } from '../src/game/ally-combat.js'

test('classmate slots receive distinct combat roles', () => {
  assert.equal(allyCombatProfile({ socialSlot: 0 }).id, 'striker')
  assert.equal(allyCombatProfile({ socialSlot: 1 }).id, 'guardian')
})

test('striker attacks faster and deals more damage than guardian', () => {
  const striker = allyCombatProfile({ socialSlot: 0 })
  const guardian = allyCombatProfile({ socialSlot: 1 })
  assert.ok(striker.damage > guardian.damage)
  assert.ok(striker.attackCooldown < guardian.attackCooldown)
})

test('guardian only heals a living ally when player health is missing', () => {
  const ally = { socialSlot: 1, combatAlly: true, hp: 100, combatAllyUntil: 30, nextAllyHealAt: 5 }
  assert.equal(allyCanHeal(ally, 6, 60, 100), true)
  assert.equal(allyCanHeal(ally, 6, 100, 100), false)
  assert.equal(allyCanHeal({ ...ally, hp: 0 }, 6, 60, 100), false)
})

test('ally cannot attack after assist duration ends', () => {
  const ally = { socialSlot: 0, combatAlly: true, hp: 100, combatAllyUntil: 10 }
  assert.equal(allyCanAttack(ally, 9), true)
  assert.equal(allyCanAttack(ally, 10), false)
})

import { allyRecoveryHp, ALLY_RECOVERY_SECONDS, ALLY_ASSIST_COOLDOWN_SECONDS } from '../src/game/ally-combat.js'

test('knocked-out ally recovers half health after the recovery interval', () => {
  assert.equal(allyRecoveryHp(145), 73)
  assert.equal(allyRecoveryHp(100), 50)
  assert.equal(ALLY_RECOVERY_SECONDS, 45)
  assert.equal(ALLY_ASSIST_COOLDOWN_SECONDS, 180)
})
