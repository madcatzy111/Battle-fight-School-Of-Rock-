import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_HALF_Z, zoneCenter, getZoneInfo } from './worldConfig'

export type BuildingBounds = { x:number; z:number; halfWidth:number; halfDepth:number }

/** Precompute deterministic building footprints once; movement checks only nearby zones. */
const ZONE_BUILDINGS:BuildingBounds[][]=Array.from({length:ZONE_COLUMNS*ZONE_ROWS},(_,index)=>{
  const zoneX=index%ZONE_COLUMNS,zoneZ=Math.floor(index/ZONE_COLUMNS)
  const [cx,cz]=zoneCenter(zoneX,zoneZ)
  if (getZoneInfo(cx,cz).kind === 'campus') return []
  const seed=zoneX*31+zoneZ*17+9
  const bounds:BuildingBounds[]=[]
  for(let i=0;i<9;i++){
    const a=((seed*(i+3)*13)%997)/997
    const b=((seed*(i+7)*19)%991)/991
    const bx=cx+(a-.5)*190,bz=cz+(b-.5)*190
    if(Math.abs(bx-cx)<35||Math.abs(bz-cz)<35)continue
    const width=9+((seed+i*11)%12),depth=9+((seed+i*5)%10)
    bounds.push({x:bx,z:bz,halfWidth:width/2+.8,halfDepth:depth/2+.8})
  }
  return bounds
})

const CAMPUS_BUILDINGS: BuildingBounds[] = [
  {x:-285,z:300,halfWidth:76,halfDepth:42},
  {x:-70,z:305,halfWidth:87,halfDepth:44},
  {x:245,z:285,halfWidth:94,halfDepth:58},
  {x:-285,z:95,halfWidth:81,halfDepth:54},
  {x:-55,z:95,halfWidth:77,halfDepth:45},
  {x:260,z:45,halfWidth:87,halfDepth:47},
  {x:260,z:-125,halfWidth:89,halfDepth:50},
  {x:185,z:-420,halfWidth:11,halfDepth:9}
]

function isBlocked(x:number,z:number,radius:number):boolean {
  for (const b of CAMPUS_BUILDINGS) {
    const closestX=Math.max(b.x-b.halfWidth,Math.min(x,b.x+b.halfWidth))
    const closestZ=Math.max(b.z-b.halfDepth,Math.min(z,b.z+b.halfDepth))
    const dx=x-closestX,dz=z-closestZ
    if(dx*dx+dz*dz<radius*radius)return true
  }
  const gx=Math.max(0,Math.min(ZONE_COLUMNS-1,Math.floor((x+WORLD_HALF_X)/ZONE_SIZE)))
  const gz=Math.max(0,Math.min(ZONE_ROWS-1,Math.floor((z+WORLD_HALF_Z)/ZONE_SIZE)))
  for(let zoneZ=Math.max(0,gz-1);zoneZ<=Math.min(ZONE_ROWS-1,gz+1);zoneZ++){
    for(let zoneX=Math.max(0,gx-1);zoneX<=Math.min(ZONE_COLUMNS-1,gx+1);zoneX++){
      for(const b of ZONE_BUILDINGS[zoneZ*ZONE_COLUMNS+zoneX]){
        const closestX=Math.max(b.x-b.halfWidth,Math.min(x,b.x+b.halfWidth))
        const closestZ=Math.max(b.z-b.halfDepth,Math.min(z,b.z+b.halfDepth))
        const dx=x-closestX,dz=z-closestZ
        if(dx*dx+dz*dz<radius*radius)return true
      }
    }
  }
  return false
}

/** Circle-vs-AABB test with axis-separated resolution for stable walking along walls. */
export function resolveBuildingCollision(
  currentX:number,currentZ:number,nextX:number,nextZ:number,radius=.85
):[number,number] {
  if(!isBlocked(nextX,nextZ,radius))return [nextX,nextZ]
  const canMoveX=!isBlocked(nextX,currentZ,radius)
  const canMoveZ=!isBlocked(currentX,nextZ,radius)
  // A blocked diagonal can still have both axis projections clear (corner cut).
  // Choose the dominant axis instead of accepting the blocked diagonal target.
  if(canMoveX&&canMoveZ){
    const moveX=Math.abs(nextX-currentX),moveZ=Math.abs(nextZ-currentZ)
    return moveX>=moveZ?[nextX,currentZ]:[currentX,nextZ]
  }
  if(canMoveX)return [nextX,currentZ]
  if(canMoveZ)return [currentX,nextZ]
  return [currentX,currentZ]
}
