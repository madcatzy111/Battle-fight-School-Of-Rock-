import { Component, Suspense } from 'react'
import type { ReactNode } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

type Maps = { color?:string; normal?:string; roughness?:string; ao?:string }
type MaterialProps = { maps?:Maps; color?:string; repeat?:[number,number]; roughness?:number; metalness?:number }

/** Safe optional PBR maps: missing files or failed requests fall back to a plain standard material. */
export function PBRMaterial({ maps, color='#ffffff', repeat=[8,8], roughness=.9, metalness=0 }:MaterialProps) {
 const entries=Object.entries(maps??{}).filter((entry):entry is [keyof Maps,string]=>typeof entry[1]==='string'&&entry[1].length>0)
 if(!entries.length) return <meshStandardMaterial color={color} roughness={roughness} metalness={metalness}/>
 return <PBRFallbackBoundary fallback={<meshStandardMaterial color={color} roughness={roughness} metalness={metalness}/>}>
  <Suspense fallback={<meshStandardMaterial color={color} roughness={roughness} metalness={metalness}/>}>
   <LoadedPBRMaps entries={entries} color={color} repeat={repeat} roughness={roughness} metalness={metalness}/>
  </Suspense>
 </PBRFallbackBoundary>
}
function LoadedPBRMaps({entries,color,repeat,roughness,metalness}:{
 entries:[keyof Maps,string][];color:string;repeat:[number,number];roughness:number;metalness:number
}) {
 const loaded=useTexture(Object.fromEntries(entries))
 const textures=Object.fromEntries(Object.entries(loaded).map(([key,texture])=>{
  texture.wrapS=THREE.RepeatWrapping
  texture.wrapT=THREE.RepeatWrapping
  texture.repeat.set(repeat[0],repeat[1])
  texture.colorSpace=key==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace
  return [key,texture]
 })) as Partial<Record<keyof Maps,THREE.Texture>>
 return <meshStandardMaterial color={color} map={textures.color} normalMap={textures.normal}
  roughnessMap={textures.roughness} aoMap={textures.ao} roughness={roughness} metalness={metalness}/>
}
class PBRFallbackBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}> {
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?this.props.fallback:this.props.children}
}
