export const ZONE_COLUMNS = 9
export const ZONE_ROWS = 16
export const ZONE_SIZE = 256
export const WORLD_WIDTH = ZONE_COLUMNS * ZONE_SIZE
export const WORLD_DEPTH = ZONE_ROWS * ZONE_SIZE
export const WORLD_HALF_X = WORLD_WIDTH / 2
export const WORLD_HALF_Z = WORLD_DEPTH / 2
export const WORLD_SIZE = Math.max(WORLD_WIDTH, WORLD_DEPTH)

export type CityName = 'Riverside City' | 'Western City' | 'Chinatown City' | 'Country Tree' | 'Fishing Jerry' | 'Boyaland'
export type ZoneInfo = { id: string; x: number; z: number; city: CityName; kind: 'urban'|'suburban'|'rural'|'coastal' }

const cityRegions: { city: CityName; x0: number; x1: number; z0: number; z1: number; kind: ZoneInfo['kind'] }[] = [
  { city:'Riverside City', x0:0, x1:3, z0:0, z1:4, kind:'urban' },
  { city:'Western City', x0:5, x1:8, z0:0, z1:4, kind:'urban' },
  { city:'Chinatown City', x0:3, x1:6, z0:6, z1:10, kind:'urban' },
  { city:'Country Tree', x0:0, x1:2, z0:11, z1:15, kind:'rural' },
  { city:'Fishing Jerry', x0:7, x1:8, z0:11, z1:15, kind:'coastal' },
  { city:'Boyaland', x0:0, x1:8, z0:5, z1:7, kind:'suburban' },
  { city:'Boyaland', x0:0, x1:8, z0:8, z1:10, kind:'suburban' }
]

export function getZoneInfo(x: number, z: number): ZoneInfo {
  const gx = Math.max(0, Math.min(ZONE_COLUMNS - 1, Math.floor((x + WORLD_HALF_X) / ZONE_SIZE)))
  const gz = Math.max(0, Math.min(ZONE_ROWS - 1, Math.floor((z + WORLD_HALF_Z) / ZONE_SIZE)))
  const region = cityRegions.find(r => gx >= r.x0 && gx <= r.x1 && gz >= r.z0 && gz <= r.z1)
  const city = region?.city ?? 'Boyaland'
  const kind = region?.kind ?? 'suburban'
  return { id:`${String(gx+1).padStart(2,'0')}-${String(gz+1).padStart(2,'0')}`, x:gx, z:gz, city, kind }
}
export const getZoneAt = getZoneInfo

export function zoneCenter(gx: number, gz: number): [number, number] {
  return [-WORLD_HALF_X + gx * ZONE_SIZE + ZONE_SIZE/2, -WORLD_HALF_Z + gz * ZONE_SIZE + ZONE_SIZE/2]
}