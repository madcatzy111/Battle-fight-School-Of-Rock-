import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MONSTER_STAGES,
  MONSTER_ENEMY_TYPES,
  MONSTER_WAVES_PER_STAGE,
  getMonsterStage,
  getMonsterWave,
  getMonsterBoss,
} from '../src/game/monster-quests.js'

test('monster side mode has eight separate human gang stages', () => {
  assert.equal(MONSTER_STAGES.length, 8)
  assert.equal(new Set(MONSTER_STAGES.map((stage) => stage.id)).size, 8)
  assert.equal(MONSTER_STAGES.every((stage) => stage.waves.length === 4), true)
})

test('each gang has its own unique boss and four waves before the boss', () => {
  const bosses = MONSTER_STAGES.map((stage) => stage.boss)
  assert.equal(new Set(bosses.map((boss) => boss.id)).size, 8)
  assert.equal(new Set(bosses.map((boss) => boss.name)).size, 8)
  assert.equal(MONSTER_WAVES_PER_STAGE, 4)
  for (const stage of MONSTER_STAGES) {
    assert.equal(getMonsterBoss(stage.id).id, stage.boss.id)
    assert.ok(stage.boss.hp > 0 && stage.boss.level > 0)
  }
})

test('all wave enemy archetypes resolve to human NPCs', () => {
  for (const stage of MONSTER_STAGES) {
    for (const wave of stage.waves) {
      assert.ok(wave.enemies.length > 0)
      for (const enemyId of wave.enemies) {
        assert.ok(MONSTER_ENEMY_TYPES[enemyId], 'missing human NPC archetype: ' + enemyId)
        assert.ok(MONSTER_ENEMY_TYPES[enemyId].hp > 0)
      }
    }
  }
})

test('stage and wave lookups reject invalid requests', () => {
  assert.equal(getMonsterStage('not-a-stage'), null)
  assert.equal(getMonsterWave('street-thugs', 0), null)
  assert.equal(getMonsterWave('street-thugs', 5), null)
  assert.equal(getMonsterWave('street-thugs', 1).enemies.length, 2)
})
