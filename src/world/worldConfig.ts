export const ZONE_COLUMNS = 80
export const ZONE_ROWS = 80
export const ZONE_SIZE = 256
export const WORLD_WIDTH = ZONE_COLUMNS * ZONE_SIZE
export const WORLD_DEPTH = ZONE_ROWS * ZONE_SIZE
export const WORLD_HALF_X = WORLD_WIDTH / 2
export const WORLD_HALF_Z = WORLD_DEPTH / 2
// These are exported by Blender 2.79 build_world_assets.py.
export const WORLD_ORIGIN_X = -6400
export const WORLD_ORIGIN_Z = -6400
export const WORLD_MAX_X = WORLD_ORIGIN_X + WORLD_WIDTH
export const WORLD_MAX_Z = WORLD_ORIGIN_Z + WORLD_DEPTH
export const WORLD_SIZE = Math.max(WORLD_WIDTH, WORLD_DEPTH)

export type CityName =
  | 'Riverside City'
  | 'Western City'
  | 'Chinatown City'
  | 'Boyaland'
  | 'Country Tree'
  | 'Fishing Jerry'
  | 'School Of Rock'
  | 'Industrial District'

export type ZoneInfo = {
  id: string
  x: number
  z: number
  city: CityName
  kind: 'urban' | 'suburban' | 'rural' | 'coastal' | 'campus'
}

// The bounds preserve the eight existing school/city IDs and match the
// irregular island centres authored by Blender 2.79b in build_world_assets.py.
const cityRegions: {
  city: CityName
  x0: number
  x1: number
  z0: number
  z1: number
  kind: ZoneInfo['kind']
}[] = [
  { city: 'Riverside City', x0: 1, x1: 19, z0: 2, z1: 30, kind: 'urban' },
  { city: 'Western City', x0: 20, x1: 41, z0: 2, z1: 29, kind: 'urban' },
  { city: 'Chinatown City', x0: 41, x1: 59, z0: 4, z1: 27, kind: 'urban' },
  { city: 'Boyaland', x0: 60, x1: 79, z0: 2, z1: 30, kind: 'suburban' },
  { city: 'Country Tree', x0: 1, x1: 18, z0: 53, z1: 75, kind: 'rural' },
  { city: 'Fishing Jerry', x0: 19, x1: 41, z0: 54, z1: 74, kind: 'coastal' },
  { city: 'School Of Rock', x0: 41, x1: 60, z0: 52, z1: 77, kind: 'campus' },
  { city: 'Industrial District', x0: 62, x1: 79, z0: 54, z1: 74, kind: 'urban' }
]

export function getZoneInfo(x: number, z: number): ZoneInfo {
  const gx = Math.max(0, Math.min(ZONE_COLUMNS - 1, Math.floor((x - WORLD_ORIGIN_X) / ZONE_SIZE)))
  const gz = Math.max(0, Math.min(ZONE_ROWS - 1, Math.floor((z - WORLD_ORIGIN_Z) / ZONE_SIZE)))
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
    WORLD_ORIGIN_X + gx * ZONE_SIZE + ZONE_SIZE / 2,
    WORLD_ORIGIN_Z + gz * ZONE_SIZE + ZONE_SIZE / 2
  ]
}
