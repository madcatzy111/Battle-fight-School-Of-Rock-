import { useMemo } from 'react'
import { ZONE_COLUMNS, ZONE_ROWS, ZONE_SIZE, WORLD_HALF_X, WORLD_HALF_Z, WORLD_DEPTH, zoneCenter, getZoneInfo } from './worldConfig'

function Building({ position, width, depth, height, color, roof = '#9c513b' }: {
  position:[number,number,number]; width:number; depth:number; height:number; color:string; roof?:string
}) {
  return <group position={position}>
    <mesh position={[0,height/2,0]} castShadow receiveShadow>
      <boxGeometry args={[width,height,depth]} />
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
    <mesh position={[0,height+0.35,0]} castShadow>
      <boxGeometry args={[width+0.8,0.7,depth+0.8]} />
      <meshStandardMaterial color={roof} roughness={0.9} />
    </mesh>
    {Array.from({length:Math.max(1,Math.floor(height/3))}).map((_,i) =>
      <mesh key={i} position={[0,2+i*3,depth/2+0.012]}>
        <planeGeometry args={[Math.min(width*.42,2.4),1.25]} />
        <meshStandardMaterial color="#a9d5dc" emissive="#24434b" emissiveIntensity={0.18} />
      </mesh>
    )}
  </group>
}
function Tree({ position, scale=1 }: {position:[number,number,number];scale?:number}) {
  return <group position={position} scale={scale}>
    <mesh position={[0,2,0]} castShadow><cylinderGeometry args={[.35,.55,4,7]} /><meshStandardMaterial color="#68412b" /></mesh>
    <mesh position={[0,5,0]} castShadow><icosahedronGeometry args={[2.2,1]} /><meshStandardMaterial color="#3f7549" roughness={1} /></mesh>
  </group>
}
function Zone({ gx, gz }: {gx:number;gz:number}) {
  const [cx,cz] = zoneCenter(gx,gz)
  const info = getZoneInfo(cx,cz)
  const seed = gx*31+gz*17+9
  const buildings = useMemo(() => {
    const arr=[]
    for(let i=0;i<5;i++) {
      const a = (seed*(i+3)*13)%100/100
      const b = (seed*(i+7)*19)%100/100
      const x = cx + (a-.5)*170
      const z = cz + (b-.5)*170
      if(Math.abs(x-cx)<23 || Math.abs(z-cz)<23) continue
      const h = info.kind === 'urban' ? 8 + ((seed+i*7)%5)*3 : 4 + ((seed+i*3)%3)*1.5
      arr.push({x,z,w:10+((seed+i*11)%10),d:10+((seed+i*5)%9),h})
    }
    return arr
  },[cx,cz,seed,info.kind])
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[cx,0,cz]} receiveShadow>
      <planeGeometry args={[ZONE_SIZE,ZONE_SIZE]} />
      <meshStandardMaterial color={info.kind==='rural'?'#78935a':info.kind==='coastal'?'#b8aa82':'#b7b2a5'} roughness={1}/>
    </mesh>
    <mesh position={[cx,.04,cz]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[46,ZONE_SIZE]} /><meshStandardMaterial color="#45484a" roughness={1}/>
    </mesh>
    <mesh position={[cx,.045,cz]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[ZONE_SIZE,46]} /><meshStandardMaterial color="#45484a" roughness={1}/>
    </mesh>
    {Array.from({length:8}).map((_,i)=><mesh key={i} position={[cx,.06,cz-112+i*32]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[.35,9]} /><meshBasicMaterial color="#e7d9a5"/>
    </mesh>)}
    {buildings.map((b,i)=><Building key={i} position={[b.x,.08,b.z]} width={b.w} depth={b.d} height={b.h} color={i%2?'#d8c7a8':'#c9b69a'} />)}
    {Array.from({length:4}).map((_,i)=><Tree key={i} position={[cx+(i%2?1:-1)*94,.1,cz+(i<2?-1:1)*94]} scale={.75+(i%3)*.12}/>)}
    <mesh position={[cx,.12,cz]}><boxGeometry args={[ZONE_SIZE,.12,ZONE_SIZE]}/><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.08}/></mesh>
  </group>
}
export function WorldMap() {
  return <group>
    {Array.from({length:ZONE_COLUMNS*ZONE_ROWS}).map((_,i)=>{
      const gx=i%ZONE_COLUMNS, gz=Math.floor(i/ZONE_COLUMNS)
      return <Zone key={`${gx}-${gz}`} gx={gx} gz={gz}/>
    })}
    <mesh rotation={[-Math.PI/2,0,0]} position={[WORLD_HALF_X+65,-.15,0]}>
      <planeGeometry args={[130,WORLD_DEPTH+130]}/><meshStandardMaterial color="#287f91" roughness={.3}/>
    </mesh>
  </group>
}