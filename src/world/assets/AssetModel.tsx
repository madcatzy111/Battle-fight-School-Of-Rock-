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
class ModelErrorBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed ? this.props.fallback : this.props.children}
}
/** Loads actual GLB models from public/assets/models and safely degrades if an asset is not installed yet. */
export function AssetModel({ url, position, rotation=0, scale=1, fallbackColor='#9b806d' }: {
  url:string; position:[number,number,number]; rotation?:number; scale?:number; fallbackColor?:string
}) {
  return <group position={position} rotation={[0,rotation,0]}>
    <ModelErrorBoundary fallback={<mesh position={[0,1.5,0]} castShadow>
      <boxGeometry args={[3,3,3]}/><meshStandardMaterial color={fallbackColor} wireframe/>
    </mesh>}>
      <Suspense fallback={null}><LoadedModel url={url} scale={scale}/></Suspense>
    </ModelErrorBoundary>
  </group>
}
