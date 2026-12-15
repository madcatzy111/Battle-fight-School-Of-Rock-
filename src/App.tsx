import { Canvas } from '@react-three/fiber'
import { Environment, PerspectiveCamera, Sky } from '@react-three/drei'
import { Suspense, useState } from 'react'
import { WorldMap } from './world/WorldMap'
import { Player } from './world/Player'

function Scene({ playerPosition, onPositionChange }: {
  playerPosition: [number, number, number]
  onPositionChange: (position: [number, number, number]) => void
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
      <Player cameraMode="third-person" onPositionChange={onPositionChange} />
    </Suspense>
    <Environment preset="city" />
  </>
}

export default function App() {
  const [playerPosition, setPlayerPosition] = useState<[number, number, number]>([0, 0, -430])

  return (
    <main className="game-shell">
      <Canvas shadows dpr={[1, 1.75]}>
        <PerspectiveCamera makeDefault position={[0, 18, 28]} fov={55} />
        <Scene playerPosition={playerPosition} onPositionChange={setPlayerPosition} />
      </Canvas>
    </main>
  )
}
