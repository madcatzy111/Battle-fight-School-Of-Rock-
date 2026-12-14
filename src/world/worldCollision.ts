import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_HALF_Z, zoneCenter, getZoneInfo } from './worldConfig'

export type BuildingBounds = { x:number; z:number; halfWidth:number; halfDepth:number }

/** Recreates the same deterministic building footprint layout used by WorldMap. */
export function getNearbyBuildingBounds(x:number,z:number,radius=1):BuildingBounds[] {
  const gx=Math.max(0,Math.min(ZONE_COLUMNS-1,Math.floor((x+WORLD_HALF_X)/ZONE_SIZE)))
  const gz=Math.max(0,Math.min(ZONE_ROWS-1,Math.floor((z+WORLD_HALF_Z)/ZONE_SIZE)))
  const bounds:BuildingBounds[]=[]
  for(let zoneZ=Math.max(0,gz-radius);zoneZ<=Math.min(ZONE_ROWS-1,gz+radius);zoneZ++){
    for(let zoneX=Math.max(0,gx-radius);zoneX<=Math.min(ZONE_COLUMNS-1,gx+radius);zoneX++){
      const [cx,cz]=zoneCenter(zoneX,zoneZ)
      const info=getZoneInfo(cx,cz)
      const seed=zoneX*31+zoneZ*17+9
      for(let i=0;i<9;i++){
        const a=((seed*(i+3)*13)%997)/997
        const b=((seed*(i+7)*19)%991)/991
        const bx=cx+(a-.5)*190
        const bz=cz+(b-.5)*190
        if(Math.abs(bx-cx)<35||Math.abs(bz-cz)<35)continue
        const h=info.kind==='urban'?9+((seed+i*7)%7)*3:info.kind==='rural'?4+((seed+i*3)%3)*1.4:5+((seed+i*5)%4)*2
        const width=9+((seed+i*11)%12)
        const depth=9+((seed+i*5)%10)
        bounds.push({x:bx,z:bz,halfWidth:width/2+.8,halfDepth:depth/2+.8})
      }
    }
  }
  return bounds
}

/** Circle-vs-AABB test with axis-separated resolution for stable walking along walls. */
export function resolveBuildingCollision(
  currentX:number,currentZ:number,nextX:number,nextZ:number,radius=.85
):[number,number] {
  const buildings=getNearbyBuildingBounds(nextX,nextZ,1)
  let x=nextX,z=nextZ
  for(const b of buildings){
    const closestX=Math.max(b.x-b.halfWidth,Math.min(x,b.x+b.halfWidth))
    const closestZ=Math.max(b.z-b.halfDepth,Math.min(z,b.z+b.halfDepth))
    const dx=x-closestX,dz=z-closestZ
    if(dx*dx+dz*dz>=radius*radius)continue
    const testX=Math.max(b.x-b.halfWidth,Math.min(currentX,b.x+b.halfWidth))
    const testZ=Math.max(b.z-b.halfDepth,Math.min(currentZ,b.z+b.halfDepth))
    const xBlocked=(x-testX)!==0 && Math.abs(x-b.x)<b.halfWidth+radius
    const zBlocked=(z-testZ)!==0 && Math.abs(z-b.z)<b.halfDepth+radius
    if(xBlocked&& !zBlocked)x=currentX
    else if(zBlocked&& !xBlocked)z=currentZ
    else {
      const overlapX=b.halfWidth+radius-Math.abs(x-b.x)
      const overlapZ=b.halfDepth+radius-Math.abs(z-b.z)
      if(overlapX<overlapZ)x=currentX
      else z=currentZ
    }
  }
  return [x,z]
}
