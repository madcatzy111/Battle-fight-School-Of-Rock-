import { useMemo } from 'react'
import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_DEPTH, zoneCenter, getZoneInfo } from './worldConfig'
import { Canal } from './Canal'
import { AssetModel } from './assets/AssetModel'
import { RIVERSIDE_ASSET_PLAN } from './assets/riversideAssetPlan'
import { PBRMaterial } from './assets/PBRMaterial'
import { MODEL_ASSETS, PBR_TEXTURES } from './assets/assetManifest'

type ZoneModel = { id:string; url:string; position:[number,number,number]; rotation?:number; scale?:number }

function Zone({ gx, gz, detail }: {gx:number;gz:number;detail:'full'|'mid'}) {
 const [cx,cz]=zoneCenter(gx,gz), info=getZoneInfo(cx,cz), seed=gx*31+gz*17+9
 const buildings=useMemo(()=>{
  const arr=[]
  for(let i=0;i<9;i++){
   const a=((seed*(i+3)*13)%997)/997, b=((seed*(i+7)*19)%991)/991
   const x=cx+(a-.5)*190,z=cz+(b-.5)*190
   if(Math.abs(x-cx)<35||Math.abs(z-cz)<35)continue
   const h=info.kind==='urban'?9+((seed+i*7)%7)*3:info.kind==='rural'?4+((seed+i*3)%3)*1.4:5+((seed+i*5)%4)*2
   arr.push({x,z,w:9+((seed+i*11)%12),d:9+((seed+i*5)%10),h,seed:seed+i})
  }
  return arr
 },[cx,cz,seed,info.kind])
 const groundColor=info.kind==='rural'?'#54764a':info.kind==='coastal'?'#a89b76':'#65704f'
 return info.kind === 'campus' ? (
  <mesh rotation={[-Math.PI/2,0,0]} position={[cx,-.20,cz]} receiveShadow>
    <planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/>
    <PBRMaterial maps={PBR_TEXTURES.grass} color="#54764a" repeat={[12,12]} roughness={1}/>
  </mesh>
 ) : <group>
  <mesh rotation={[-Math.PI/2,0,0]} position={[cx,-.08,cz]} receiveShadow><planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.grass} color={groundColor} repeat={[12,12]} roughness={1}/></mesh>
  {/* Asphalt crossroad, lane markings and raised Thai footpaths */}
  <mesh position={[cx,.015,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[15,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[5,48]} roughness={.96}/></mesh>
  <mesh position={[cx,.016,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[ZONE_SIZE,15]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[48,5]} roughness={.96}/></mesh>
  {[-1,1].map(side=><group key={side}>
   <mesh position={[cx+side*10.5,.13,cz]}><boxGeometry args={[5.5,.26,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.sidewalk} color="#b9b5a9" repeat={[2,24]} roughness={.94}/></mesh>
   <mesh position={[cx,.13,cz+side*10.5]}><boxGeometry args={[ZONE_SIZE,.26,5.5]}/><PBRMaterial maps={PBR_TEXTURES.sidewalk} color="#b9b5a9" repeat={[24,2]} roughness={.94}/></mesh>
   <mesh position={[cx+side*7.65,.09,cz]}><boxGeometry args={[.25,.16,ZONE_SIZE]}/><meshStandardMaterial color="#88877e" roughness={1}/></mesh>
   <mesh position={[cx,.09,cz+side*7.65]}><boxGeometry args={[ZONE_SIZE,.16,.25]}/><meshStandardMaterial color="#88877e" roughness={1}/></mesh>
  </group>)}
  {Array.from({length:9}).map((_,i)=><group key={i}>
   <mesh position={[cx,.03,cz-112+i*28]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.18,5]}/><meshBasicMaterial color="#e7dfc3"/></mesh>
   <mesh position={[cx-112+i*28,.03,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[5,.18]}/><meshBasicMaterial color="#e7dfc3"/></mesh>
  </group>)}
  {buildings.slice(0,detail==='full'?9:3).map((b,i)=><Building key={i} position={[b.x,.02,b.z]} width={b.w} depth={b.d} height={b.h} color={facadeColors[(b.seed)%facadeColors.length]} roof={roofColors[(b.seed)%roofColors.length]} seed={b.seed}/>)}
  {Array.from({length:detail==='full'?8:3}).map((_,i)=><Tree key={i} position={[cx+(i%4-1.5)*48,.02,cz+(i<4?-1:1)*91]} scale={.7+(i%3)*.13} variant={i%2}/>)}
  {(detail==='full'?[-1,1]:[-1]).map(side=><group key={side}>
    <StreetLamp position={[cx+side*14,.02,cz-76]}/>
    <StreetLamp position={[cx+side*14,.02,cz+76]}/>
  </group>)}
  <mesh position={[cx,.11,cz]}><boxGeometry args={[ZONE_SIZE,.08,ZONE_SIZE]}/><meshBasicMaterial color="#ffffff" wireframe transparent opacity={.025}/></mesh>
 </group>
}

function Zone({ gx, gz, detail }: {gx:number;gz:number;detail:'full'|'mid'}) {
 const [cx,cz]=zoneCenter(gx,gz), info=getZoneInfo(cx,cz), seed=gx*31+gz*17+9
 const groundColor=info.kind==='rural'?'#54764a':info.kind==='coastal'?'#a89b76':'#65704f'
 const zoneModels = useMemo(() => {
  if (info.kind === 'campus') return []
  const cityAssets = [
   {url:MODEL_ASSETS.thaiShop, x:cx-72, z:cz-72},
   {url:MODEL_ASSETS.thaiShophouse, x:cx+72, z:cz-72},
   {url:info.kind==='urban'?MODEL_ASSETS.apartment:MODEL_ASSETS.marketStall, x:cx-72, z:cz+72},
   {url:info.kind==='urban'?MODEL_ASSETS.workshop:MODEL_ASSETS.thaiShop, x:cx+72, z:cz+72}
  ]
  const keep = detail === 'full' ? cityAssets : [cityAssets[0], cityAssets[2]]
  const models:ZoneModel[] = keep.map((item,index)=>({
   id:`zone-building-${gx}-${gz}-${index}`, url:item.url,
   position:[item.x,0,item.z] as [number,number,number], scale:1
  }))
  const treeCount = detail === 'full' ? 6 : 3
  for (let i=0;i<treeCount;i++) {
   const palm = (seed+i)%3===0
   models.push({
    id:`zone-tree-${gx}-${gz}-${i}`,
    url:palm?MODEL_ASSETS.palmTree:MODEL_ASSETS.tropicalTree,
    position:[cx+((i%3)-1)*78,0,cz+(i<3?-1:1)*94],
    scale:0.8+((seed+i)%4)*0.08
   })
  }
  const lampCount = detail === 'full' ? 4 : 2
  for (let i=0;i<lampCount;i++) {
   const side = i%2===0 ? -1 : 1
   models.push({
    id:`zone-lamp-${gx}-${gz}-${i}`, url:MODEL_ASSETS.streetLamp,
    position:[cx+side*12.2,0,cz+(i<2?-78:78)],
    scale:1
   })
  }
  if (info.kind !== 'rural' && info.kind !== 'coastal' && seed%7===0) {
   models.push({
    id:`zone-mini-mart-${gx}-${gz}`, url:MODEL_ASSETS.convenienceStore,
    position:[cx+5,0,cz+72], scale:0.72
   })
  }
  return models
 },[cx,cz,detail,gx,gz,info.kind,seed])
 return info.kind === 'campus' ? (
  <mesh rotation={[-Math.PI/2,0,0]} position={[cx,-.20,cz]} receiveShadow>
   <planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/>
   <PBRMaterial maps={PBR_TEXTURES.grass} color="#54764a" repeat={[12,12]} roughness={1}/>
  </mesh>
 ) : <group>
  <mesh rotation={[-Math.PI/2,0,0]} position={[cx,-.08,cz]} receiveShadow><planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/><meshStandardMaterial color={groundColor} roughness={1}/></mesh>
  <mesh position={[cx,.015,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[15,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[5,48]} roughness={.96}/></mesh>
  <mesh position={[cx,.016,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[ZONE_SIZE,15]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[48,5]} roughness={.96}/></mesh>
  {[-1,1].map(side=><group key={side}>
   <mesh position={[cx+side*10.5,.13,cz]}><boxGeometry args={[5.5,.26,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.sidewalk} color="#b9b5a9" repeat={[2,24]} roughness={.94}/></mesh>
   <mesh position={[cx,.13,cz+side*10.5]}><boxGeometry args={[ZONE_SIZE,.26,5.5]}/><PBRMaterial maps={PBR_TEXTURES.sidewalk} color="#b9b5a9" repeat={[24,2]} roughness={.94}/></mesh>
   <mesh position={[cx+side*7.65,.09,cz]}><boxGeometry args={[.25,.16,ZONE_SIZE]}/><meshStandardMaterial color="#88877e" roughness={1}/></mesh>
   <mesh position={[cx,.09,cz+side*7.65]}><boxGeometry args={[ZONE_SIZE,.16,.25]}/><meshStandardMaterial color="#88877e" roughness={1}/></mesh>
  </group>)}
  {Array.from({length:9}).map((_,i)=><group key={i}>
   <mesh position={[cx,.03,cz-112+i*28]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.18,5]}/><meshBasicMaterial color="#e7dfc3"/></mesh>
   <mesh position={[cx-112+i*28,.03,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[5,.18]}/><meshBasicMaterial color="#e7dfc3"/></mesh>
  </group>)}
  {zoneModels.map(model=><AssetModel key={model.id} url={model.url} position={model.position} rotation={model.rotation} scale={model.scale}/>)}
  <mesh position={[cx,.11,cz]}><boxGeometry args={[ZONE_SIZE,.08,ZONE_SIZE]}/><meshBasicMaterial color="#ffffff" wireframe transparent opacity={.025}/></mesh>
 </group>
}
export function WorldMap({ playerPosition=[0,0,0] }: {playerPosition?:[number,number,number]}) {
 const playerGX=Math.max(0,Math.min(ZONE_COLUMNS-1,Math.floor((playerPosition[0]+WORLD_HALF_X)/ZONE_SIZE)))
 const playerGZ=Math.max(0,Math.min(ZONE_ROWS-1,Math.floor((playerPosition[2]+WORLD_DEPTH/2)/ZONE_SIZE)))
 const activeZones=useMemo(()=>{
  const zones:number[]=[]
  for(let gz=Math.max(0,playerGZ-2);gz<=Math.min(ZONE_ROWS-1,playerGZ+2);gz++)
   for(let gx=Math.max(0,playerGX-2);gx<=Math.min(ZONE_COLUMNS-1,playerGX+2);gx++) zones.push(gz*ZONE_COLUMNS+gx)
  return zones
 },[playerGX,playerGZ])
 const activeAssets=useMemo(()=>RIVERSIDE_ASSET_PLAN.filter(asset=>{
  const dx=asset.position[0]-playerPosition[0],dz=asset.position[2]-playerPosition[2]
  return dx*dx+dz*dz<=(ZONE_SIZE*2.8)**2
 }),[playerPosition[0],playerPosition[2]])
 return <group>
  {activeZones.map(i=>{
   const gx=i%ZONE_COLUMNS,gz=Math.floor(i/ZONE_COLUMNS)
   const distance=Math.max(Math.abs(gx-playerGX),Math.abs(gz-playerGZ))
   return <Zone key={i} gx={gx} gz={gz} detail={distance<=1?'full':'mid'}/>
  })}
  {activeAssets.map(asset=><AssetModel key={asset.id} url={asset.model} position={asset.position} rotation={asset.rotation} scale={asset.scale}/>)}
  <Canal length={WORLD_DEPTH*.88} width={24} depth={5.5} position={[-WORLD_HALF_X+ZONE_SIZE*4.4,0,0]}/>
  <mesh rotation={[-Math.PI/2,0,0]} position={[WORLD_HALF_X+65,-.15,0]}><planeGeometry args={[130,WORLD_DEPTH+130]}/><meshStandardMaterial color="#287f91" roughness={.28} metalness={.12}/></mesh>
 </group>
}
