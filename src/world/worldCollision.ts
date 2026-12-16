import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_HALF_Z, zoneCenter, getZoneInfo } from './worldConfig'

export type BuildingBounds = { x:number; z:number; halfWidth:number; halfDepth:number }

const ZONE_BUILDINGS:BuildingBounds[][]=Array.from({length:ZONE_COLUMNS*ZONE_ROWS},(_,index)=>{
  const zoneX=index%ZONE_COLUMNS,zoneZ=Math.floor(index/ZONE_COLUMNS)
  const [cx,cz]=zoneCenter(zoneX,zoneZ)
  if(getZoneInfo(cx,cz).kind==='campus') return []
  return [
    {x:cx-72,z:cz-72,halfWidth:10,halfDepth:11},
    {x:cx+72,z:cz-72,halfWidth:8,halfDepth:10},
    {x:cx-72,z:cz+72,halfWidth:20,halfDepth:16},
    {x:cx+72,z:cz+72,halfWidth:20,halfDepth:16}
  ]
})

// Blender's glTF exporter maps Blender +Y to Three.js -Z; campus Z footprints are mirrored accordingly.
const RIVERSIDE_BUILDINGS:BuildingBounds[]=[
  {x:-1488,z:-1536,halfWidth:12,halfDepth:13},
  {x:-1380,z:-512,halfWidth:12,halfDepth:13},
  {x:-1488,z:512,halfWidth:12,halfDepth:13},
  {x:-1380,z:1536,halfWidth:12,halfDepth:13},
  {x:-1502,z:-512,halfWidth:7,halfDepth:6},
  {x:-1366,z:512,halfWidth:7,halfDepth:6}
]

const FISHING_MARKET_BUILDINGS:BuildingBounds[]=[
  {x:2280,z:1450,halfWidth:6.5,halfDepth:4.5},
  {x:2320,z:1450,halfWidth:6.5,halfDepth:4.5},
  {x:2280,z:1850,halfWidth:6.5,halfDepth:4.5},
  {x:2320,z:1850,halfWidth:6.5,halfDepth:4.5},
  {x:2280,z:2250,halfWidth:6.5,halfDepth:4.5}
]

const FISHING_COLD_STORAGE:BuildingBounds[]=[
  {x:2030,z:1850,halfWidth:14,halfDepth:10}
]

const FISHING_DELIVERY_VEHICLES:BuildingBounds[]=[
  {x:2041,z:1840,halfWidth:2.4,halfDepth:1.4},
  {x:2079,z:1860,halfWidth:2.4,halfDepth:1.4}
]

const FISHING_GEAR_SHOP:BuildingBounds[]=[
  {x:2140,z:1160,halfWidth:8,halfDepth:6}
]

const FISHING_NET_REPAIR:BuildingBounds[]=[
  {x:2080,z:1300,halfWidth:8,halfDepth:6}
]

const FISHING_MARINE_FUEL:BuildingBounds[]=[
  {x:2280,z:2350,halfWidth:13,halfDepth:11}
]
const FISHING_CARGO_SHED:BuildingBounds[]=[
  {x:2340,z:2360,halfWidth:10,halfDepth:5}
]
const FISHING_PARKED_TRUCKS:BuildingBounds[]=[
  {x:2297,z:2091,halfWidth:1.8,halfDepth:2.4},
  {x:2323,z:2109,halfWidth:1.8,halfDepth:2.4}
]

const FISHING_BOATYARD:BuildingBounds[]=[
  {x:2100,z:2460,halfWidth:12,halfDepth:9}
]
const FISHING_COLD_STORE:BuildingBounds[]=[
  {x:2180,z:2460,halfWidth:12,halfDepth:9}
]

const FISHING_SEAFOOD_SHOPS:BuildingBounds[]=[
  {x:1940,z:1500,halfWidth:7.2,halfDepth:7.2},
  {x:1940,z:1690,halfWidth:7.2,halfDepth:7.2},
  {x:1940,z:1880,halfWidth:7.2,halfDepth:7.2}
]

const FISHING_PROCESSING_PLANT:BuildingBounds[]=[
  {x:2000,z:2140,halfWidth:16,halfDepth:12},
  {x:2016,z:2164,halfWidth:1.8,halfDepth:2.8}
]

const FISHING_SEA_VIEW_PAVILION:BuildingBounds[]=[
  {x:2444,z:1238,halfWidth:9,halfDepth:7}
]

const FISHING_WHOLESALE_HALL:BuildingBounds[]=[
  {x:2420,z:1710,halfWidth:14,halfDepth:10}
]

const FISHING_RESTAURANTS:BuildingBounds[]=[
  {x:2180,z:1650,halfWidth:9,halfDepth:11},
  {x:2180,z:2050,halfWidth:9,halfDepth:11}
]

const FISHING_COTTAGES:BuildingBounds[]=[
  {x:2140,z:1510,halfWidth:7,halfDepth:6},
  {x:2140,z:1900,halfWidth:7,halfDepth:6},
  {x:2140,z:2290,halfWidth:7,halfDepth:6}
]

const CAMPUS_BUILDINGS:BuildingBounds[]=[
  {x:-285,z:-300,halfWidth:76,halfDepth:42},
  {x:-70,z:-305,halfWidth:87,halfDepth:44},
  {x:245,z:-285,halfWidth:94,halfDepth:58},
  {x:-285,z:-95,halfWidth:81,halfDepth:54},
  {x:-55,z:-95,halfWidth:77,halfDepth:45},
  {x:260,z:-45,halfWidth:87,halfDepth:47},
  {x:260,z:125,halfWidth:89,halfDepth:50},
  {x:185,z:420,halfWidth:11,halfDepth:9}
]

function isBlocked(x:number,z:number,radius:number):boolean {
  const test=(b:BuildingBounds)=>{
    const closestX=Math.max(b.x-b.halfWidth,Math.min(x,b.x+b.halfWidth))
    const closestZ=Math.max(b.z-b.halfDepth,Math.min(z,b.z+b.halfDepth))
    const dx=x-closestX,dz=z-closestZ
    return dx*dx+dz*dz<radius*radius
  }
  if(CAMPUS_BUILDINGS.some(test)||RIVERSIDE_BUILDINGS.some(test)||FISHING_MARKET_BUILDINGS.some(test)||FISHING_COTTAGES.some(test)||FISHING_RESTAURANTS.some(test)||FISHING_COLD_STORAGE.some(test)||FISHING_DELIVERY_VEHICLES.some(test)||FISHING_GEAR_SHOP.some(test)||FISHING_NET_REPAIR.some(test)||FISHING_BOATYARD.some(test)||FISHING_COLD_STORE.some(test)||FISHING_MARINE_FUEL.some(test)||FISHING_CARGO_SHED.some(test)||FISHING_PARKED_TRUCKS.some(test)||FISHING_SEA_VIEW_PAVILION.some(test)||FISHING_WHOLESALE_HALL.some(test)||FISHING_PROCESSING_PLANT.some(test)||FISHING_SEAFOOD_SHOPS.some(test))return true
  const gx=Math.max(0,Math.min(ZONE_COLUMNS-1,Math.floor((x+WORLD_HALF_X)/ZONE_SIZE)))
  const gz=Math.max(0,Math.min(ZONE_ROWS-1,Math.floor((z+WORLD_HALF_Z)/ZONE_SIZE)))
  for(let zoneZ=Math.max(0,gz-1);zoneZ<=Math.min(ZONE_ROWS-1,gz+1);zoneZ++){
    for(let zoneX=Math.max(0,gx-1);zoneX<=Math.min(ZONE_COLUMNS-1,gx+1);zoneX++){
      if(ZONE_BUILDINGS[zoneZ*ZONE_COLUMNS+zoneX].some(test))return true
    }
  }
  return false
}

export function resolveBuildingCollision(
  currentX:number,currentZ:number,nextX:number,nextZ:number,radius=.85
):[number,number] {
  if(!isBlocked(nextX,nextZ,radius))return [nextX,nextZ]
  const canMoveX=!isBlocked(nextX,currentZ,radius)
  const canMoveZ=!isBlocked(currentX,nextZ,radius)
  if(canMoveX&&canMoveZ){
    const moveX=Math.abs(nextX-currentX),moveZ=Math.abs(nextZ-currentZ)
    return moveX>=moveZ?[nextX,currentZ]:[currentX,nextZ]
  }
  if(canMoveX)return [nextX,currentZ]
  if(canMoveZ)return [currentX,nextZ]
  return [currentX,currentZ]
}
