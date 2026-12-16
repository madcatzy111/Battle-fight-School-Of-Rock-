export const ZONE_COLUMNS = 80
export const ZONE_ROWS = 80
export const ZONE_SIZE = 256
export const WORLD_WIDTH = ZONE_COLUMNS * ZONE_SIZE
export const WORLD_DEPTH = ZONE_ROWS * ZONE_SIZE
export const WORLD_HALF_X = WORLD_WIDTH / 2
export const WORLD_HALF_Z = WORLD_DEPTH / 2
export const WORLD_SIZE = Math.max(WORLD_WIDTH, WORLD_DEPTH)

export type CityName =
  | 'Riverside City'
  | 'Western City'
  | 'Chinatown City'
  | 'Country Tree'
  | 'Fishing Jerry'
  | 'Boyaland'
  | 'Industrial District'
  | 'School Of Rock'

export type ZoneInfo = {
  id: string
  x: number
  z: number
  city: CityName
  kind: 'urban' | 'suburban' | 'rural' | 'coastal' | 'campus'
}

// The technical college occupies a contiguous 4x4-zone landmark district
// at the center of the 20.48km x 20.48km world.
const cityRegions: {
  city: CityName
  x0: number
  x1: number
  z0: number
  z1: number
  kind: ZoneInfo['kind']
}[] = [
  { city: 'Riverside City', x0: 1, x1: 11, z0: 1, z1: 23, kind: 'urban' },
  { city: 'Western City', x0: 13, x1: 23, z0: 1, z1: 23, kind: 'urban' },
  { city: 'Chinatown City', x0: 25, x1: 35, z0: 1, z1: 23, kind: 'urban' },
  { city: 'Boyaland', x0: 37, x1: 48, z0: 1, z1: 23, kind: 'suburban' },
  { city: 'Country Tree', x0: 1, x1: 11, z0: 26, z1: 48, kind: 'rural' },
  { city: 'Fishing Jerry', x0: 13, x1: 23, z0: 26, z1: 48, kind: 'coastal' },
  { city: 'School Of Rock', x0: 25, x1: 35, z0: 26, z1: 48, kind: 'campus' },
  { city: 'Industrial District', x0: 37, x1: 48, z0: 26, z1: 48, kind: 'urban' }
]

export function getZoneInfo(x: number, z: number): ZoneInfo {
  const gx = Math.max(0, Math.min(ZONE_COLUMNS - 1, Math.floor((x + WORLD_HALF_X) / ZONE_SIZE)))
  const gz = Math.max(0, Math.min(ZONE_ROWS - 1, Math.floor((z + WORLD_HALF_Z) / ZONE_SIZE)))
  const region = cityRegions.find(r => gx >= r.x0 && gx <= r.x1 && gz >= r.z0 && gz <= r.z1)
  const city = region?.city ?? 'Boyaland'
  const kind = region?.kind ?? 'coastal'
  return {
    id: `${String(gx + 1).padStart(2, '0')}-${String(gz + 1).padStart(2, '0')}`,
    x: gx,
    z: gz,
    city,
    kind
  }
}

export const getZoneAt = getZoneInfo

export function zoneCenter(gx: number, gz: number): [number, number] {
  return [
    -WORLD_HALF_X + gx * ZONE_SIZE + ZONE_SIZE / 2,
    -WORLD_HALF_Z + gz * ZONE_SIZE + ZONE_SIZE / 2
  ]
}
