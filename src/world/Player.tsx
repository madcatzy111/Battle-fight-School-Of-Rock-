import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { WORLD_HALF_X, WORLD_HALF_Z } from './worldConfig'

export function Player({ cameraMode, onPositionChange }: { cameraMode:'isometric'|'third-person'; onPositionChange:(position:[number,number,number])=>void }) {
  const group = useRef<THREE.Group>(null!)
  const keys = useRef<Record<string,boolean>>({})
  const direction = useRef(new THREE.Vector3())
  const lastReported = useRef('')
  const { camera } = useThree()
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{ if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) { keys.current[e.code]=true; } }
    const up=(e:KeyboardEvent)=>{ keys.current[e.code]=false }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up)
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up)}
  },[])
  useFrame((_,delta)=>{
    if(!group.current) return
    const k=keys.current
    direction.current.set(Number(!!(k.KeyD||k.ArrowRight))-Number(!!(k.KeyA||k.ArrowLeft)),0,Number(!!(k.KeyS||k.ArrowDown))-Number(!!(k.KeyW||k.ArrowUp)))
    if(direction.current.lengthSq()>0){
      direction.current.normalize()
      group.current.position.addScaledVector(direction.current,Math.min(delta,.05)*18)
      group.current.position.x=THREE.MathUtils.clamp(group.current.position.x,-WORLD_HALF_X+2,WORLD_HALF_X-2)
      group.current.position.z=THREE.MathUtils.clamp(group.current.position.z,-WORLD_HALF_Z+2,WORLD_HALF_Z-2)
      group.current.rotation.y=Math.atan2(direction.current.x,direction.current.z)
    }
    const p=group.current.position
    const signature = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`
    if(signature !== lastReported.current){ lastReported.current = signature; onPositionChange([p.x,p.y,p.z]) }
    if(cameraMode==='third-person'){
      const desired=new THREE.Vector3(p.x,p.y+8,p.z+17).applyAxisAngle(new THREE.Vector3(0,1,0),group.current.rotation.y)
      camera.position.lerp(desired,1-Math.pow(.001,delta))
      camera.lookAt(p.x,p.y+2.3,p.z)
    }
  })
  return <group ref={group} position={[0,0,0]}>
    <mesh position={[0,1.05,0]} castShadow>
      <capsuleGeometry args={[.65,1.1,4,8]}/>
      <meshStandardMaterial color="#9b4636" roughness={.8}/>
    </mesh>
    <mesh position={[0,2.15,0]} castShadow>
      <sphereGeometry args={[.62,16,12]}/>
      <meshStandardMaterial color="#e5b894"/>
    </mesh>
    <mesh position={[0,2.25,.12]}>
      <sphereGeometry args={[.08,8,8]}/>
      <meshBasicMaterial color="#2a1b18"/>
    </mesh>
    <mesh position={[0,.08,0]} rotation={[-Math.PI/2,0,0]}>
      <circleGeometry args={[1.1,24]}/>
      <meshBasicMaterial color="#20252a" transparent opacity={.35}/>
    </mesh>
  </group>
}