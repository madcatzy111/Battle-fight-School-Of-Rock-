import { Canvas } from '@react-three/fiber'
import { Environment, PerspectiveCamera, Sky } from '@react-three/drei'
import { Suspense, useState } from 'react'
import { AuthGate } from './auth/AuthGate'
import { WorldMap } from './world/WorldMap'
import { Player } from './world/Player'

function Scene({ playerPosition, onPositionChange, mobileInput, cameraYaw }: {
  playerPosition: [number, number, number]
  onPositionChange: (position: [number, number, number]) => void
  mobileInput: Record<string, boolean>
  cameraYaw: number
}) {
  return <>
    <color attach="background" args={['#a9c9d6']} />
    <Sky sunPosition={[80, 100, 40]} />
    <ambientLight intensity={0.85} />
    <directionalLight
      position={[120, 180, 80]}
      intensity={2.0}
      castShadow
      shadow-mapSize={[2048, 2048]}
    />
    <Suspense fallback={null}>
      <WorldMap playerPosition={playerPosition} />
      <Player cameraMode="third-person" onPositionChange={onPositionChange} mobileInput={mobileInput} cameraYaw={cameraYaw} />
    </Suspense>
    <Environment preset="city" />
  </>
}

export default function App() {
  const [playerPosition, setPlayerPosition] = useState<[number, number, number]>([640, 0, 640])
  const [mobileInput, setMobileInput] = useState<Record<string, boolean>>({})
  const [cameraYaw, setCameraYaw] = useState(0)
  const hold = (key: string, pressed: boolean) => setMobileInput(current => ({ ...current, [key]: pressed }))

  return (
    <AuthGate><main className="game-shell">
      <Canvas shadows dpr={[1, 1.75]}>
        <PerspectiveCamera makeDefault position={[0, 18, 28]} fov={55} />
        <Scene playerPosition={playerPosition} onPositionChange={setPlayerPosition} mobileInput={mobileInput} cameraYaw={cameraYaw} />
      </Canvas>
      <div className="game-hud" aria-label="ปุ่มควบคุมเกม">
        <div className="move-pad">
          <button className="move-btn move-up" aria-label="เดินหน้า" onPointerDown={() => hold('forward', true)} onPointerUp={() => hold('forward', false)} onPointerLeave={() => hold('forward', false)} onContextMenu={e => e.preventDefault()}>▲</button>
          <button className="move-btn move-left" aria-label="เดินซ้าย" onPointerDown={() => hold('left', true)} onPointerUp={() => hold('left', false)} onPointerLeave={() => hold('left', false)} onContextMenu={e => e.preventDefault()}>◀</button>
          <button className="move-btn move-down" aria-label="ถอยหลัง" onPointerDown={() => hold('back', true)} onPointerUp={() => hold('back', false)} onPointerLeave={() => hold('back', false)} onContextMenu={e => e.preventDefault()}>▼</button>
          <button className="move-btn move-right" aria-label="เดินขวา" onPointerDown={() => hold('right', true)} onPointerUp={() => hold('right', false)} onPointerLeave={() => hold('right', false)} onContextMenu={e => e.preventDefault()}>▶</button>
        </div>
        <div className="camera-pad">
          <span>หมุนกล้อง</span>
          <button className="turn-btn" aria-label="หมุนกล้องซ้าย" onClick={() => setCameraYaw(yaw => yaw + Math.PI / 6)}>↶</button>
          <button className="turn-btn" aria-label="หมุนกล้องขวา" onClick={() => setCameraYaw(yaw => yaw - Math.PI / 6)}>↷</button>
        </div>
      </div>
    </main></AuthGate>
  )
}
