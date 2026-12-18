export const RESOURCE_INTERACTION_RANGE = 5.5

export const RESOURCE_LABELS = Object.freeze({
  tree: 'ต้นไม้',
  ore: 'แร่',
  fish: 'จุดตกปลา',
  fruit: 'ผลไม้',
  crop: 'พืชผล',
})

export function resourceDistance(player, node) {
  const px = Number(player?.x)
  const pz = Number(player?.z)
  const nx = Number(node?.x ?? node?.mesh?.position?.x)
  const nz = Number(node?.z ?? node?.mesh?.position?.z)
  if (![px, pz, nx, nz].every(Number.isFinite)) return Infinity
  return Math.hypot(px - nx, pz - nz)
}

export function canInteractWithResource(player, node, now = Date.now()) {
  if (!node || node.active === false || node.mesh?.visible === false) return false
  const respawnAt = node.respawn_at ? new Date(node.respawn_at).getTime() : 0
  if (Number.isFinite(respawnAt) && respawnAt > now) return false
  return resourceDistance(player, node) <= RESOURCE_INTERACTION_RANGE
}
