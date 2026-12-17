export function readWorldGrid(db) {
  const source = db.world || {}
  const columns = Number.isFinite(source.columns) ? source.columns : 120
  const rows = Number.isFinite(source.rows) ? source.rows : 120
  const zoneSize = Number.isFinite(source.zoneSize) ? source.zoneSize : 256
  const originX = Number.isFinite(source.originX) ? source.originX : (-columns * zoneSize) / 2
  const originZ = Number.isFinite(source.originZ) ? source.originZ : (-rows * zoneSize) / 2
  const road = source.roadGrid || {}
  return {
    columns,
    rows,
    zoneSize,
    originX,
    originZ,
    minX: Number.isFinite(source.minX) ? source.minX : originX,
    minZ: Number.isFinite(source.minZ) ? source.minZ : originZ,
    maxX: Number.isFinite(source.maxX) ? source.maxX : originX + columns * zoneSize,
    maxZ: Number.isFinite(source.maxZ) ? source.maxZ : originZ + rows * zoneSize,
    railCities: Array.isArray(source.railCities) ? source.railCities : [0, 1, 2, 6],
    roadGrid: {
      spacing: Number.isFinite(road.spacing) ? road.spacing : 64,
      offsetX: Number.isFinite(road.offsetX) ? road.offsetX : 0,
      offsetZ: Number.isFinite(road.offsetZ) ? road.offsetZ : 0,
    },
  }
}

export function zoneAt(world, x, z) {
  const gx = Math.max(0, Math.min(world.columns - 1, Math.floor((x - world.originX) / world.zoneSize)))
  const gz = Math.max(0, Math.min(world.rows - 1, Math.floor((z - world.originZ) / world.zoneSize)))
  return { gx, gz, index: gz * world.columns + gx }
}

export function roadCenterAt(world, value, axis = 'x') {
  const spacing = world.roadGrid.spacing
  const offset = axis === 'z' ? world.roadGrid.offsetZ : world.roadGrid.offsetX
  return Math.round((value - offset) / spacing) * spacing + offset
}

export function insideWorld(world, x, z, margin = 0) {
  return (
    x >= world.minX + margin &&
    x <= world.maxX - margin &&
    z >= world.minZ + margin &&
    z <= world.maxZ - margin
  )
}
