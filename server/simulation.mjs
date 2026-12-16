export function clampMovement(current, requested, elapsed, speed) {
  const dx = requested.x - current.x
  const dz = requested.z - current.z
  const maxStep = speed * Math.max(0.04, Math.min(0.25, elapsed)) + 0.28
  const step = Math.hypot(dx, dz)
  if (step <= maxStep) return { x: requested.x, z: requested.z }
  if (!step) return { x: current.x, z: current.z }
  const scale = maxStep / step
  return { x: current.x + dx * scale, z: current.z + dz * scale }
}

export function calculatePvpDamage(chain, ranged = false) {
  const safeChain = Math.max(1, Math.floor(Number(chain) || 1))
  const critical = safeChain >= 5 && safeChain % 5 === 0
  const multiplier = Math.min(2.6, 1 + safeChain * 0.105)
  const damage = Math.max(1, Math.round((ranged ? 9 : 6) * multiplier * (critical ? 1.42 : 1)))
  return { chain: safeChain, damage, critical }
}

export function canPvpDuel(attacker, defender) {
  if (!attacker || !defender || attacker.userId === defender.userId) return false
  if (attacker.indoor || defender.indoor || attacker.mode === 3 || attacker.mode !== defender.mode) return false
  if (attacker.mode === 1) return true
  if (attacker.mode === 2) return attacker.team !== defender.team
  return attacker.school !== defender.school && (!attacker.crew || attacker.crew !== defender.crew)
}

export function isValidPvpHit(attacker, defender, now) {
  const distance = Math.hypot(attacker.x - defender.x, attacker.z - defender.z)
  const range = attacker.ranged ? 11 : 3.7
  let difference = (attacker.angle - Math.atan2(defender.x - attacker.x, defender.z - attacker.z) + Math.PI) % (Math.PI * 2)
  if (difference < 0) difference += Math.PI * 2
  const facing = Math.abs(difference - Math.PI)
  return distance <= range && facing <= 1.25 && now - attacker.lastAttackAt >= 360
}
