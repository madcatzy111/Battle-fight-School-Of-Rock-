import { useMemo } from 'react'
import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_DEPTH, zoneCenter, getZoneInfo } from './worldConfig'
import { buildingsForZone } from './cityLayout'
import { Canal } from './Canal'
import { FishingHarbor } from './FishingHarbor'
import { AssetModel } from './assets/AssetModel'
import { RIVERSIDE_ASSET_PLAN } from './assets/riversideAssetPlan'
import { PBRMaterial } from './assets/PBRMaterial'
import { MODEL_ASSETS, PBR_TEXTURES } from './assets/assetManifest'

function Building({ type, x, z, width, depth, height }: {
 type:string; x:number; z:number; width:number; depth:number; height:number
}) {
 const palette:Record<string,{wall:string;roof:string;accent:string}> = {
  house:{wall:'#e5d2b4',roof:'#9b4638',accent:'#d9a45d'},
  'rural-house':{wall:'#d9c39d',roof:'#8c4b35',accent:'#c18b45'},
  farmhouse:{wall:'#d9c39d',roof:'#75533d',accent:'#b28c55'},
  'coastal-house':{wall:'#e5e0cf',roof:'#43808a',accent:'#d5a85c'},
  townhouse:{wall:'#dfc5a8',roof:'#78473b',accent:'#d2a05c'},
  apartment:{wall:'#cfc7b8',roof:'#4e5965',accent:'#6e9aab'},
  'thai-shop':{wall:'#e7d8bd',roof:'#9c3d32',accent:'#d7a44e'},
  'thai-shophouse':{wall:'#d8c5a8',roof:'#6f4639',accent:'#d1a35e'},
  workshop:{wall:'#b9c0bd',roof:'#485b68',accent:'#d4a34d'},
  'mechanic-shop':{wall:'#b9c0bd',roof:'#354c60',accent:'#d4a34d'},
  'convenience-store':{wall:'#e6dfca',roof:'#bd3d31',accent:'#e0a83f'},
  cafe:{wall:'#e7d4bd',roof:'#704b3a',accent:'#c18a58'},
  restaurant:{wall:'#e3d1b3',roof:'#8d3e35',accent:'#d3a35d'},
  clinic:{wall:'#e7e9df',roof:'#4f887e',accent:'#8eb5a7'},
  barber:{wall:'#d8c5ae',roof:'#344d66',accent:'#c64d43'},
  market:{wall:'#d8c6a9',roof:'#a94b35',accent:'#d8a04a'},
  warehouse:{wall:'#b9b9b0',roof:'#525c60',accent:'#b28b54'},
  office:{wall:'#c8d0ce',roof:'#485b69',accent:'#6e9ca5'},
  pharmacy:{wall:'#e8e8db',roof:'#4d8d80',accent:'#91b8a4'},
  garage:{wall:'#c2c1b7',roof:'#465766',accent:'#d19c45'},
  'farm-shed':{wall:'#bda77f',roof:'#66513b',accent:'#a47a4a'},
  greenhouse:{wall:'#9cb5a0',roof:'#6d8e83',accent:'#b6d0c0'},
  'seafood-shop':{wall:'#e4ded0',roof:'#387b88',accent:'#d3a653'},
  'fish-market':{wall:'#d8d0bc',roof:'#367888',accent:'#d9a84c'},
  'cold-storage':{wall:'#c8d6d6',roof:'#506d78',accent:'#8fb6bd'},
  'boat-workshop':{wall:'#c0b9a7',roof:'#51666b',accent:'#d0a052'},
  'college-workshop':{wall:'#d9d0bb',roof:'#273e59',accent:'#c69a4f'},
  'college-classroom':{wall:'#e0d5bd',roof:'#2e4964',accent:'#c69a4f'},
  'college-lab':{wall:'#d3dcd8',roof:'#344d63',accent:'#7eaaa5'},
  'college-library':{wall:'#d8c9aa',roof:'#31445a',accent:'#c49a57'},
  'college-canteen':{wall:'#e1d1b3',roof:'#8e4737',accent:'#c49a57'},
  'college-gym':{wall:'#c8c8bd',roof:'#34475b',accent:'#c49a57'},
  'college-dorm':{wall:'#d6c7b1',roof:'#354c65',accent:'#c49a57'},
  'college-office':{wall:'#d9d1bf',roof:'#394e65',accent:'#c49a57'}
 }
 const colors=palette[type] || palette.house
 const doorWidth=1.8, sideWidth=(width-doorWidth)/2
 const shopLike=/shop|store|cafe|restaurant|market|clinic|barber|pharmacy|workshop|garage|office|canteen/.test(type)
 const floors=height>15?3:height>10?2:1
 return <group position={[x,0,z]}>
  <mesh position={[0,height/2,-depth/2]} castShadow receiveShadow>
   <boxGeometry args={[width,height,.24]}/><meshStandardMaterial color={colors.wall} roughness={.9}/>
  </mesh>
  {[-1,1].map(side=><mesh key={side} position={[side*(width/2-.12),height/2,0]} castShadow receiveShadow>
   <boxGeometry args={[.24,height,depth]}/><meshStandardMaterial color={colors.wall} roughness={.9}/>
  </mesh>)}
  {[-1,1].map(side=><mesh key={side} position={[side*(doorWidth/2+sideWidth/2),height/2,depth/2]} castShadow receiveShadow>
   <boxGeometry args={[sideWidth,height,.24]}/><meshStandardMaterial color={colors.wall} roughness={.9}/>
  </mesh>)}
  <mesh position={[0,height-(height-2.7)/2,depth/2]}>
   <boxGeometry args={[doorWidth,height-2.7,.24]}/><meshStandardMaterial color={colors.wall}/>
  </mesh>
  <mesh position={[0,height+.18,0]} castShadow>
   <boxGeometry args={[width+.5,.36,depth+.5]}/><meshStandardMaterial color={colors.roof} roughness={.82}/>
  </mesh>
  {type.includes('house') || type==='farmhouse' ? <mesh position={[0,height+.85,0]} rotation={[0,Math.PI/4,0]} castShadow>
   <coneGeometry args={[width*.72,1.45,4]}/><meshStandardMaterial color={colors.roof} roughness={.9}/>
  </mesh> : null}
  {Array.from({length:floors},(_,row)=><group key={row}>
   {[-1,1].map(side=><mesh key={side} position={[side*(doorWidth/2+sideWidth*.5),Math.min(height-1.2,2.1+row*3.05),depth/2+.14]}>
    <boxGeometry args={[Math.min(2.1,sideWidth*.55),1.35,.07]}/><meshPhysicalMaterial color="#80b4c1" roughness={.2} metalness={.2} transparent opacity={.82}/>
   </mesh>)}
   {[-1,1].map(side=><mesh key={side} position={[side*(width/2+.02),Math.min(height-1.2,2.1+row*3.05),0]}>
    <boxGeometry args={[.07,1.35,Math.min(2.2,depth*.25)]}/><meshPhysicalMaterial color="#80b4c1" roughness={.2} metalness={.2} transparent opacity={.82}/>
   </mesh>)}
  </group>)}
  <mesh position={[-.48,1.27,depth/2+.18]}>
   <boxGeometry args={[.84,2.5,.09]}/><meshPhysicalMaterial color="#75aebd" transparent opacity={.48} roughness={.16} metalness={.2}/>
  </mesh>
  <mesh position={[.48,1.27,depth/2+.18]}>
   <boxGeometry args={[.84,2.5,.09]}/><meshPhysicalMaterial color="#75aebd" transparent opacity={.48} roughness={.16} metalness={.2}/>
  </mesh>
  {[ -.94,0,.94 ].map((px,i)=><mesh key={i} position={[px,1.27,depth/2+.25]}>
   <boxGeometry args={[.045,2.65,.08]}/><meshStandardMaterial color="#5b6667" metalness={.7} roughness={.32}/>
  </mesh>)}
  <mesh position={[0,2.68,depth/2+.25]}>
   <boxGeometry args={[2.05,.09,.08]}/><meshStandardMaterial color="#5b6667" metalness={.7}/>
  </mesh>
  {shopLike ? <group>
   <mesh position={[0,Math.min(height-1.3,3.55),depth/2+.28]}>
    <boxGeometry args={[width*.64,.65,.14]}/><meshStandardMaterial color={colors.roof} roughness={.7}/>
   </mesh>
   <mesh position={[0,Math.min(height-1.3,3.55)-.43,depth/2+.34]}>
    <boxGeometry args={[width*.69,.12,.65]}/><meshStandardMaterial color={colors.accent}/>
   </mesh>
  </group> : null}
  {Array.from({length:Math.max(1,Math.floor(width/5))},(_,i)=><mesh key={i} position={[-width/2+2.5+i*5,.08,depth/2+.42]}>
   <boxGeometry args={[.13,.16,.12]}/><meshStandardMaterial color="#d6b46b" metalness={.4}/>
  </mesh>)}
 </group>
}

function Zone({ gx, gz, detail }: {gx:number;gz:number;detail:'full'|'mid'}) {
 const [cx,cz]=zoneCenter(gx,gz), info=getZoneInfo(cx,cz)
 const groundColor=info.kind==='rural'?'#54764a':info.kind==='coastal'?'#a89b76':info.kind==='campus'?'#617b50':'#65704f'
 const cityBuildings=useMemo(()=>buildingsForZone(gx,gz,info.kind).slice(0,detail==='full'?16:6),[gx,gz,info.kind,detail])
 const props=useMemo(()=>{
  const result=[]
  const treeCount=detail==='full'?4:2
  for(let i=0;i<treeCount;i++){
   const corner=i%4
   result.push({
    id:`zone-tree-${gx}-${gz}-${i}`,url:(gx+gz+i)%3===0?MODEL_ASSETS.palmTree:MODEL_ASSETS.tropicalTree,
    position:[cx+(corner%2===0?-116:116),0,cz+(corner<2?-116:116)] as [number,number,number],
    scale:.78+((gx*7+gz*11+i)%4)*.07
   })
  }
  const lampCount=detail==='full'?2:1
  for(let i=0;i<lampCount;i++) result.push({
   id:`zone-lamp-${gx}-${gz}-${i}`,url:MODEL_ASSETS.streetLamp,
   position:[cx+(i===0?-15:15),0,cz+(i===0?-18:18)] as [number,number,number],scale:1
  })
  return result
 },[cx,cz,detail,gx,gz])
 return <group>
  <mesh rotation={[-Math.PI/2,0,0]} position={[cx,-.08,cz]} receiveShadow>
   <planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/>
   <PBRMaterial maps={PBR_TEXTURES.grass} color={groundColor} repeat={[12,12]} roughness={1}/>
  </mesh>
  <mesh position={[cx,.015,cz]} rotation={[-Math.PI/2,0,0]}>
   <planeGeometry args={[15,ZONE_SIZE]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[5,48]} roughness={.96}/>
  </mesh>
  <mesh position={[cx,.016,cz]} rotation={[-Math.PI/2,0,0]}>
   <planeGeometry args={[ZONE_SIZE,15]}/><PBRMaterial maps={PBR_TEXTURES.asphalt} color="#777777" repeat={[48,5]} roughness={.96}/>
  </mesh>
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
  {cityBuildings.map(building=><Building key={building.id} {...building}/>)}
  {props.map(item=><AssetModel key={item.id} url={item.url} position={item.position} scale={item.scale}/>)}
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
  {playerPosition[0]>1750 && playerPosition[2]>1050 && <FishingHarbor/>}
  <mesh rotation={[-Math.PI/2,0,0]} position={[WORLD_HALF_X+65,-.15,0]}>
   <planeGeometry args={[130,WORLD_DEPTH+130]}/><meshStandardMaterial color="#287f91" roughness={.28} metalness={.12}/>
  </mesh>
 </group>
}
