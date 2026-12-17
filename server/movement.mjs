// Movement guard for normal free-roam packets. Mission teleports are handled separately.
export function plausibleMove(previous, next, elapsedMs, allowWarp = false) {
  if (!Number.isFinite(next?.x) || !Number.isFinite(next?.z)) return false
  if (Math.abs(next.x) > 20480 || Math.abs(next.z) > 20480) return false
  if (!previous || allowWarp) return true
  const seconds = Math.max(0.05, Math.min(elapsedMs / 1000, 2))
  const speed = next.ride ? 125 : 18
  return Math.hypot(next.x - previous.x, next.z - previous.z) <= speed * seconds + 8
}
