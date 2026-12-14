import { useMemo } from 'react'
import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_DEPTH, zoneCenter, getZoneInfo } from './worldConfig'
import { Canal } from './Canal'
import { AssetModel } from './assets/AssetModel'
import { MODEL_ASSETS } from './assets/assetManifest'

function Building({ position, width, depth, height, color, roof = '#9c513b' }: {
  position:[number,number,number]; width:number; depth:number; height:number; color:string; roof?:string
}) {
  return <group position={position}>
    <mesh position={[0,height/2,0]} castShadow receiveShadow><boxGeometry args={[width,height,depth]}/><meshStandardMaterial color={color} roughness={.88}/></mesh>
    <mesh position={[0,height+.35,0]} castShadow><boxGeometry args={[width+.8,.7,depth+.8]}/><meshStandardMaterial color={roof} roughness={.9}/></mesh>
    {Array.from({length:Math.max(1,Math.floor(height/3))}).map((_,i)=><mesh key={i} position={[0,2+i*3,depth/2+.012]}>
      <planeGeometry args={[Math.min(width*.42,2.4),1.25]}/><meshStandardMaterial color="#8ebdc8" metalness={.12} roughness={.22}/>
    </mesh>)}
  </group>
}
function Tree({ position, scale=1 }: {position:[number,number,number];scale?:number}) {
  return <group position={position} scale={scale}>
    <mesh position={[0,2,0]} castShadow><cylinderGeometry args={[.35,.55,4,10]}/><meshStandardMaterial color="#68412b"/></mesh>
    <mesh position={[0,5,0]} castShadow><icosahedronGeometry args={[2.2,2]}/><meshStandardMaterial color="#3f7549" roughness={1}/></mesh>
  </group>
}
function Zone({ gx, gz }: {gx:number;gz:number}) {
  const [cx,cz] = zoneCenter(gx,gz)
  const info = getZoneInfo(cx,cz)
  const seed = gx*31+gz*17+9
  const buildings = useMemo(() => {
    const arr=[]
    for(let i=0;i<5;i++){
      const a=(seed*(i+3)*13)%100/100, b=(seed*(i+7)*19)%100/100
      const x=cx+(a-.5)*170, z=cz+(b-.5)*170
      if(Math.abs(x-cx)<23||Math.abs(z-cz)<23) continue
      const h=info.kind==='urban'?8+((seed+i*7)%5)*3:4+((seed+i*3)%3)*1.5
      arr.push({x,z,w:10+((seed+i*11)%10),d:10+((seed+i*5)%9),h})
    }
    return arr
  },[cx,cz,seed,info.kind])
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[cx,0,cz]} receiveShadow>
      <planeGeometry args={[ZONE_SIZE,ZONE_SIZE]}/><meshStandardMaterial color={info.kind==='rural'?'#627d4d':info.kind==='coastal'?'#b8aa82':'#a6a49a'} roughness={1}/>
    </mesh>
    <mesh position={[cx,.04,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[46,ZONE_SIZE]}/><meshStandardMaterial color="#303638" roughness={.94}/></mesh>
    <mesh position={[cx,.045,cz]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[ZONE_SIZE,46]}/><meshStandardMaterial color="#303638" roughness={.94}/></mesh>
    {/* Raised Thai-style sidewalk strips along both sides of each road */}
    {[-1,1].map(side=><group key={side}>
      <mesh position={[cx+side*29,.22,cz]}><boxGeometry args={[11,.42,ZONE_SIZE]}/><meshStandardMaterial color="#b9b6ac" roughness={.88}/></mesh>
      <mesh position={[cx,.22,cz+side*29]}><boxGeometry args={[ZONE_SIZE,.42,11]}/><meshStandardMaterial color="#b9b6ac" roughness={.88}/></mesh>
    </group>)}
    {Array.from({length:8}).map((_,i)=><mesh key={i} position={[cx,.06,cz-112+i*32]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[.35,9]}/><meshBasicMaterial color="#e7d9a5"/>
    </mesh>)}
    {buildings.map((b,i)=><Building key={i} position={[b.x,.08,b.z]} width={b.w} depth={b.d} height={b.h} color={i%2?'#d8c7a8':'#c9b69a'}/>)}
    {Array.from({length:4}).map((_,i)=><Tree key={i} position={[cx+(i%2?1:-1)*94,.1,cz+(i<2?-1:1)*94]} scale={.75+(i%3)*.12}/>)}
    {/* GLB landmark slots: replace these files with distinct Thai assets as they are acquired. */}
    {gx===1&&gz===1&&<AssetModel url={MODEL_ASSETS.thaiShop} position={[cx+65,.1,cz-65]} scale={1.1}/>}
    {gx===2&&gz===1&&<AssetModel url={MODEL_ASSETS.workshop} position={[cx+70,.1,cz+68]} scale={1.2}/>}
    {gx===4&&gz===8&&<AssetModel url={MODEL_ASSETS.school} position={[cx+68,.1,cz-70]} scale={1.3}/>}
    {gx===7&&gz===12&&<AssetModel url={MODEL_ASSETS.marketStall} position={[cx-70,.1,cz+65]} scale={1}/>}
    <mesh position={[cx,.12,cz]}><boxGeometry args={[ZONE_SIZE,.12,ZONE_SIZE]}/><meshBasicMaterial color="#ffffff" wireframe transparent opacity={.045}/></mesh>
  </group>
}
export function WorldMap() {
  return <group>
    {Array.from({length:ZONE_COLUMNS*ZONE_ROWS}).map((_,i)=><Zone key={i} gx={i%ZONE_COLUMNS} gz={Math.floor(i/ZONE_COLUMNS)}/>)}
    {/* Long, deep urban canal: water surface at -0.55m, bed at -5.5m for future swim physics. */}
    <Canal length={WORLD_DEPTH*.88} width={24} depth={5.5} position={[-WORLD_HALF_X+ZONE_SIZE*4.4,0,0]}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[WORLD_HALF_X+65,-.15,0]}>
      <planeGeometry args={[130,WORLD_DEPTH+130]}/><meshStandardMaterial color="#287f91" roughness={.28} metalness={.12}/>
    </mesh>
  </group>
}
