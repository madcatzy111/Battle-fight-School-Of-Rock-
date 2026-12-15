import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { WORLD_DEPTH, WORLD_HALF_X, WORLD_HALF_Z, ZONE_SIZE } from './worldConfig'
import { resolveBuildingCollision } from './worldCollision'

export function Player({ cameraMode, onPositionChange, mobileInput = {}, cameraYaw = 0 }: { cameraMode:'isometric'|'third-person'; onPositionChange:(position:[number,number,number])=>void; mobileInput?:Record<string,boolean>; cameraYaw?:number }) {
  const group = useRef<THREE.Group>(null!)
  const walkingRig = useRef<THREE.Group>(null!)
  const swimmingRig = useRef<THREE.Group>(null!)
  const swimArms = useRef<THREE.Group>(null!)
  const swimLegs = useRef<THREE.Group>(null!)
  const groundShadow = useRef<THREE.Mesh>(null!)
  const keys = useRef<Record<string,boolean>>({})
  const direction = useRef(new THREE.Vector3())
  const lastReported = useRef('')
  const swimTime = useRef(0)
  const swimmingState = useRef(false)
  const { camera } = useThree()

  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{ if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) keys.current[e.code]=true }
    const up=(e:KeyboardEvent)=>{ keys.current[e.code]=false }
    const clear=()=>{ keys.current={} }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up); window.addEventListener('blur',clear)
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear)}
  },[])

  useFrame((_,delta)=>{
    if(!group.current) return
    const dt=Math.min(delta,.05)
    const p=group.current.position
    const canalCenterX=-WORLD_HALF_X+ZONE_SIZE*4.4
    const bridgeZ=[-2048,-1024,0,1024,2048]
    const onCanalBridge=(x:number,z:number)=>Math.abs(x-canalCenterX)<19 && bridgeZ.some(bridge=>Math.abs(z-bridge)<5.2)
    const dockStations=[-1536,-512,512,1536]
    const onCanalDock=(x:number,z:number)=>dockStations.some((station,index)=>
      Math.abs(z-station)<4.5 &&
      (index%2===0 ? x-canalCenterX<=-1.8 && x-canalCenterX>=-15.2 : x-canalCenterX>=1.8 && x-canalCenterX<=15.2)
    )
    const onCanalAccessWalk=(x:number,z:number)=>dockStations.some((station,index)=>
      Math.abs(z-station)<2.2 &&
      (index%2===0 ? x-canalCenterX<=-13 && x-canalCenterX>=-31 : x-canalCenterX>=13 && x-canalCenterX<=31)
    )
    const inCanal=(x:number,z:number)=>Math.abs(x-canalCenterX)<12 && Math.abs(z)<WORLD_DEPTH*.44 && !onCanalBridge(x,z) && !onCanalDock(x,z) && !onCanalAccessWalk(x,z)
    const currentlySwimming=inCanal(p.x,p.z)
    const k=keys.current
    direction.current.set(Number(!!(k.KeyD||k.ArrowRight||mobileInput.right))-Number(!!(k.KeyA||k.ArrowLeft||mobileInput.left)),0,Number(!!(k.KeyS||k.ArrowDown||mobileInput.back))-Number(!!(k.KeyW||k.ArrowUp||mobileInput.forward))).applyAxisAngle(new THREE.Vector3(0,1,0),cameraYaw)

    if(direction.current.lengthSq()>0){
      direction.current.normalize()
      const movementSpeed=currentlySwimming?8:18
      const nextX=THREE.MathUtils.clamp(p.x+direction.current.x*dt*movementSpeed,-WORLD_HALF_X+2,WORLD_HALF_X-2)
      const nextZ=THREE.MathUtils.clamp(p.z+direction.current.z*dt*movementSpeed,-WORLD_HALF_Z+2,WORLD_HALF_Z-2)
      const [resolvedX,resolvedZ]=resolveBuildingCollision(p.x,p.z,nextX,nextZ)
      p.x=resolvedX
      p.z=resolvedZ
      if(!currentlySwimming || inCanal(resolvedX,resolvedZ)) group.current.rotation.y=Math.atan2(direction.current.x,direction.current.z)
    }

    const swimming=inCanal(p.x,p.z)
    swimmingState.current=swimming
    walkingRig.current.visible=!swimming
    swimmingRig.current.visible=swimming
    if(groundShadow.current) groundShadow.current.visible=!swimming
    const onBridge=onCanalBridge(p.x,p.z)
    const onDock=onCanalDock(p.x,p.z)
    const onAccessWalk=onCanalAccessWalk(p.x,p.z)
    const targetY=swimming ? -0.95 : onBridge ? 0.55 : onDock ? 0.43 : onAccessWalk ? 0.32 : 0
    p.y=THREE.MathUtils.damp(p.y,targetY,swimming?7:9,dt)

    if(swimming){
      swimTime.current+=dt
      if(swimArms.current) swimArms.current.rotation.z=Math.sin(swimTime.current*7)*.28
      if(swimLegs.current){
        swimLegs.current.children[0].rotation.x=Math.PI/2+Math.sin(swimTime.current*7+.35)*.34
        swimLegs.current.children[1].rotation.x=Math.PI/2+Math.sin(swimTime.current*7+Math.PI+.35)*.34
      }
      swimmingRig.current.position.y=Math.sin(swimTime.current*3.2)*.045
    }else{
      if(swimArms.current) swimArms.current.rotation.z=0
      if(swimLegs.current){swimLegs.current.children[0].rotation.x=Math.PI/2;swimLegs.current.children[1].rotation.x=Math.PI/2}
      swimmingRig.current.position.y=0
    }

    const signature=`${Math.round(p.x/4)},${Math.round(p.y)},${Math.round(p.z/4)}`
    if(signature!==lastReported.current){lastReported.current=signature;onPositionChange([p.x,p.y,p.z])}
    if(cameraMode==='third-person'){
      const cameraOffset=new THREE.Vector3(0,swimming?3.2:8,swimming?8:17).applyAxisAngle(new THREE.Vector3(0,1,0),cameraYaw+group.current.rotation.y)
      const desired=new THREE.Vector3(p.x,p.y,p.z).add(cameraOffset)
      camera.position.lerp(desired,1-Math.pow(.001,dt))
      camera.lookAt(p.x,p.y+(swimming ? 0.35 : 2.3),p.z)
    }
  })

  return <group ref={group} position={[640,0,640]}>
    <group ref={walkingRig}>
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
    </group>
    <group ref={swimmingRig} visible={false}>
      <mesh position={[0,.02,0]} rotation={[Math.PI/2,0,0]} castShadow>
        <capsuleGeometry args={[.48,.95,4,10]}/>
        <meshStandardMaterial color="#9b4636" roughness={.8}/>
      </mesh>
      <mesh position={[0,.16,.86]} castShadow>
        <sphereGeometry args={[.43,16,12]}/>
        <meshStandardMaterial color="#e5b894"/>
      </mesh>
      <mesh position={[0,.2,1.22]}>
        <sphereGeometry args={[.055,8,8]}/>
        <meshBasicMaterial color="#2a1b18"/>
      </mesh>
      <group ref={swimArms}>
        <mesh position={[-.53,-.02,.18]} rotation={[0,0,-.38]} castShadow>
          <capsuleGeometry args={[.14,.72,3,8]}/>
          <meshStandardMaterial color="#9b4636"/>
        </mesh>
        <mesh position={[.53,-.02,.18]} rotation={[0,0,.38]} castShadow>
          <capsuleGeometry args={[.14,.72,3,8]}/>
          <meshStandardMaterial color="#9b4636"/>
        </mesh>
      </group>
      <group ref={swimLegs} position={[0,-.04,-.55]}>
        <group position={[-.25,0,-.12]}>
          <mesh position={[0,0,-.34]} rotation={[Math.PI/2,0,-.12]} castShadow>
            <capsuleGeometry args={[.18,.72,3,8]}/>
            <meshStandardMaterial color="#263b50"/>
          </mesh>
        </group>
        <group position={[.25,0,-.12]}>
          <mesh position={[0,0,-.34]} rotation={[Math.PI/2,0,.12]} castShadow>
            <capsuleGeometry args={[.18,.72,3,8]}/>
            <meshStandardMaterial color="#263b50"/>
          </mesh>
        </group>
      </group>
    </group>
    <mesh ref={groundShadow} position={[0,.08,0]} rotation={[-Math.PI/2,0,0]}>
      <circleGeometry args={[1.1,24]}/>
      <meshBasicMaterial color="#20252a" transparent opacity={.35}/>
    </mesh>
  </group>
}
