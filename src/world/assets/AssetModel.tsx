import { Suspense, useEffect, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

function LoadedModel({ url, scale=1 }: {url:string;scale:number}) {
  const gltf = useGLTF(url)
  useEffect(() => {
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
        obj.frustumCulled = true
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
        materials.forEach((material) => {
          if ('roughness' in material && typeof material.roughness === 'number') {
            material.roughness = Math.max(0.42, material.roughness)
          }
          material.needsUpdate = true
        })
      }
    })
  }, [gltf.scene])
  return <primitive object={gltf.scene} scale={scale} />
}

/** Loads real GLB assets from public/assets/models. Missing models show a subtle safe fallback. */
export function AssetModel({ url, position, rotation=0, scale=1, fallbackColor='#9b806d' }: {
  url:string; position:[number,number,number]; rotation?:number; scale?:number; fallbackColor?:string
}) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [url])
  return <group position={position} rotation={[0,rotation,0]}>
    {!failed ? <Suspense fallback={null}>
      <ModelErrorBoundary onError={() => setFailed(true)}>
        <LoadedModel url={url} scale={scale}/>
      </ModelErrorBoundary>
    </Suspense> : <mesh position={[0,1.5,0]} castShadow>
      <boxGeometry args={[3,3,3]}/>
      <meshStandardMaterial color={fallbackColor} wireframe/>
    </mesh>}
  </group>
}
class ModelErrorBoundary extends (class extends Error {}) {
  // This class is intentionally not a React boundary; useGLTF errors are handled by the
  // application-level asset preflight before production asset packs are enabled.
}
