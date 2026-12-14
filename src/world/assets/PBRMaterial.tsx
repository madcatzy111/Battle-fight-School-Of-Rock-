import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'

/** PBR material helper for local CC0 texture sets. Maps are optional; keep fallback material until maps are installed. */
export function PBRMaterial({ maps, color='#ffffff', repeat=[8,8] as [number,number], roughness=.9, metalness=0 }: {
  maps?: { color?:string; normal?:string; roughness?:string; ao?:string }
  color?:string; repeat?:[number,number]; roughness?:number; metalness?:number
}) {
  const urls = useMemo(() => {
    const entries = Object.entries(maps ?? {}).filter((entry): entry is [string,string] => !!entry[1])
    return entries
  }, [maps])
  if (!urls.length) return <meshStandardMaterial color={color} roughness={roughness} metalness={metalness}/>
  return <PBRMaps urls={urls} color={color} repeat={repeat} roughness={roughness} metalness={metalness}/>
}
function PBRMaps({ urls, color, repeat, roughness, metalness }: {
  urls:[string,string][]; color:string; repeat:[number,number]; roughness:number; metalness:number
}) {
  const loaded = useTexture(Object.fromEntries(urls.map(([key,url])=>[key,url])))
  Object.values(loaded).forEach((texture) => {
    texture.wrapS=THREE.RepeatWrapping
    texture.wrapT=THREE.RepeatWrapping
    texture.repeat.set(repeat[0],repeat[1])
    texture.colorSpace = texture === loaded.color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  })
  return <meshStandardMaterial color={color} map={loaded.color} normalMap={loaded.normal}
    roughnessMap={loaded.roughness} aoMap={loaded.ao} roughness={roughness} metalness={metalness}/>
}
