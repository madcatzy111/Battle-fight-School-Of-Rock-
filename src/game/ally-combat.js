export const ALLY_COMBAT_PROFILES = Object.freeze({
  striker: Object.freeze({
    id: 'striker',
    label: 'สายบุก',
    speed: 3.35,
    attackRange: 1.55,
    attackCooldown: 1.1,
    damage: 15,
    maxHp: 100,
    healAmount: 0,
    healCooldown: 0,
  }),
  guardian: Object.freeze({
    id: 'guardian',
    label: 'สายคุ้มกัน',
    speed: 2.8,
    attackRange: 1.7,
    attackCooldown: 1.55,
    damage: 9,
    maxHp: 145,
    healAmount: 8,
    healCooldown: 7,
  }),
})

export function allyCombatProfile(npc) {
  const slot = Math.max(0, Number(npc?.socialSlot) || 0)
  const profile = slot % 2 === 0 ? ALLY_COMBAT_PROFILES.striker : ALLY_COMBAT_PROFILES.guardian
  return { ...profile }
}

export function allyCanAttack(ally, nowSeconds) {
  const profile = ally?.combatProfile || allyCombatProfile(ally)
  return Boolean(ally?.combatAlly && ally.hp > 0 && nowSeconds >= (ally.nextAllyAttackAt || 0) &&
    nowSeconds < (ally.combatAllyUntil || 0) && profile.damage > 0)
}

export function allyCanHeal(ally, nowSeconds, playerHp, playerMaxHp) {
  const profile = ally?.combatProfile || allyCombatProfile(ally)
  return Boolean(ally?.combatAlly && ally.hp > 0 && profile.healAmount > 0 &&
    playerHp < playerMaxHp && nowSeconds >= (ally.nextAllyHealAt || 0) &&
    nowSeconds < (ally.combatAllyUntil || 0))
}

export const ALLY_RECOVERY_SECONDS = 45
export const ALLY_ASSIST_COOLDOWN_SECONDS = 180

export function allyRecoveryHp(maxHp) {
  return Math.max(1, Math.ceil((Number(maxHp) || 100) * 0.5))
}
