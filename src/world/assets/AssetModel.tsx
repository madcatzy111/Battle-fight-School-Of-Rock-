import { Component, Suspense, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

function LoadedModel({ url, scale=1 }: {url:string;scale:number}) {
  const gltf = useGLTF(url)
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene])
  useEffect(() => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
        obj.frustumCulled = true
      }
    })
  }, [scene])
  return <primitive object={scene} scale={scale} />
}

/** Visible procedural stand-in keeps the streamed city populated until its GLB is installed. */
function ProceduralAsset({ url }: {url:string}) {
  const name = url.toLowerCase()
  const tree = name.includes('tree') || name.includes('palm')
  const bush = name.includes('bush')
  const lamp = name.includes('lamp') || name.includes('pole')
  const vehicle = name.includes('scooter') || name.includes('pickup')
  const stall = name.includes('stall')
  const tall = name.includes('apartment') || name.includes('school')
  const shop = name.includes('shop') || name.includes('workshop') || name.includes('store') || name.includes('station') || name.includes('apartment') || name.includes('school')
  if (tree || bush) return <group>
    <mesh position={[0, tree ? 3.1 : .65, 0]} castShadow>
      {tree ? <cylinderGeometry args={[.22,.42,6.2,8]}/> : <sphereGeometry args={[1.25,9,7]}/>}
      <meshStandardMaterial color={tree?'#765238':'#356d38'} roughness={1}/>
    </mesh>
    {tree ? <><mesh position={[0,6.1,0]} castShadow><sphereGeometry args={[2.05,12,9]}/><meshStandardMaterial color="#397d3d" roughness={1}/></mesh><mesh position={[.85,5.5,.2]}><sphereGeometry args={[1.45,10,8]}/><meshStandardMaterial color="#4b9146"/></mesh></> : null}
  </group>
  if (lamp || vehicle) return <group>
    <mesh position={[0,2.7,0]}><cylinderGeometry args={[lamp?.09:.16,lamp?.13:.2,5.4,8]}/><meshStandardMaterial color={lamp?'#555b5b':'#c43c2e'} metalness={.45} roughness={.5}/></mesh>
    {lamp ? <><mesh position={[.65,5.25,0]} rotation={[0,0,-.15]}><boxGeometry args={[1.4,.12,.12]}/><meshStandardMaterial color="#555b5b"/></mesh><mesh position={[1.25,5.08,0]}><boxGeometry args={[.55,.22,.42]}/><meshStandardMaterial color="#fff0bd" emissive="#ffcf72" emissiveIntensity={1.2}/></mesh></> : <><mesh position={[0,.8,0]}><boxGeometry args={[2.4,.8,1.15]}/><meshStandardMaterial color="#c43c2e"/></mesh><mesh position={[-.72,.32,0]}><cylinderGeometry args={[.36,.36,.18,12]}/><meshStandardMaterial color="#222222"/></mesh><mesh position={[.72,.32,0]}><cylinderGeometry args={[.36,.36,.18,12]}/><meshStandardMaterial color="#222222"/></mesh></>}
  </group>
  const width = tall ? 22 : stall ? 13 : 16
  const depth = stall ? 10 : 15
  const height = tall ? 18 : stall ? 5 : 8
  const wall = name.includes('apartment') ? '#d5c2a4' : name.includes('school') ? '#e4d8b9' : name.includes('workshop') ? '#b9b8ad' : '#e6d4b8'
  return <group>
    <mesh position={[0,height/2,0]} castShadow receiveShadow><boxGeometry args={[width,height,depth]}/><meshStandardMaterial color={wall} roughness={.92}/></mesh>
    <mesh position={[0,height+.45,0]} castShadow><boxGeometry args={[width+1,.9,depth+1]}/><meshStandardMaterial color={stall?'#b6382e':'#8e4633'} roughness={.85}/></mesh>
    {!stall && <mesh position={[0,height+.95,0]} castShadow><boxGeometry args={[width+1.5,.25,depth+1.5]}/><meshStandardMaterial color="#4b4640"/></mesh>}
    {Array.from({length:tall?3:2},(_,row)=><group key={row}>
      {[-1,0,1].map((col)=><mesh key={col} position={[col*width*.29,height*(row+1)/(tall?4:3),depth/2+.012]}><boxGeometry args={[width*.17, tall?1.8:1.45,.08]}/><meshStandardMaterial color="#75a9b7" metalness={.18} roughness={.28} emissive="#274d5a" emissiveIntensity={.15}/></mesh>)}
    </group>)}
    {!stall && <mesh position={[0,1.45,depth/2+.07]}><boxGeometry args={[1.8,2.9,.14]}/><meshStandardMaterial color="#69432e" roughness={.8}/></mesh>}
    {shop && <mesh position={[0,height+.35,depth/2+.12]}><boxGeometry args={[width*.68,.85,.18]}/><meshStandardMaterial color="#b82f25" emissive="#45100b" emissiveIntensity={.15}/></mesh>}
    {stall && <mesh position={[0,3.3,0]}><boxGeometry args={[width+1,.3,depth+1]}/><meshStandardMaterial color="#d34a32"/></mesh>}
  </group>
}
class ModelErrorBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed ? this.props.fallback : this.props.children}
}

/** Loads licensed GLBs when present; renders a visible city asset until then. */
export function AssetModel({ url, position, rotation=0, scale=1 }: {
  url:string; position:[number,number,number]; rotation?:number; scale?:number
}) {
  const fallback = <ProceduralAsset url={url}/>
  return <group position={position} rotation={[0,rotation,0]} scale={scale}>
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}><LoadedModel url={url} scale={1}/></Suspense>
    </ModelErrorBoundary>
  </group>
}
