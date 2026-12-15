import { Canvas } from '@react-three/fiber'
import { Environment, Grid, OrbitControls, PerspectiveCamera, Sky } from '@react-three/drei'
import { Suspense, useMemo, useState } from 'react'
import { WorldMap } from './world/WorldMap'
import { Player } from './world/Player'
import { ZONE_SIZE, WORLD_WIDTH, WORLD_DEPTH, WORLD_HALF_X, getZoneAt } from './world/worldConfig'

type CameraMode = 'isometric' | 'third-person'

function Scene({ cameraMode, playerPosition, onPositionChange }: {
  cameraMode: CameraMode
  playerPosition: [number, number, number]
  onPositionChange: (position: [number, number, number]) => void
}) {
  return <>
    <color attach="background" args={['#a9c9d6']} />
    <Sky sunPosition={[80, 100, 40]} />
    <ambientLight intensity={1.15} />
    <directionalLight position={[120, 180, 80]} intensity={2.0} castShadow shadow-mapSize={[2048, 2048]} />
    <Suspense fallback={null}>
      <WorldMap playerPosition={playerPosition} />
      <Player cameraMode={cameraMode} onPositionChange={onPositionChange} />
    </Suspense>
    {cameraMode === 'isometric'
      ? <OrbitControls target={[0, 0, 0]} maxPolarAngle={Math.PI / 2.15} minDistance={35} maxDistance={240} />
      : null}
    <Environment preset="city" />
  </>
}

export default function App() {
  const [cameraMode, setCameraMode] = useState<CameraMode>('isometric')
  const [showGrid, setShowGrid] = useState(false)
  const [playerPosition, setPlayerPosition] = useState<[number, number, number]>([0, 0, 0])
  const currentZone = useMemo(() => getZoneAt(playerPosition[0], playerPosition[2]), [playerPosition])
  const isSwimming = Math.abs(playerPosition[0] - (-WORLD_HALF_X + ZONE_SIZE * 4.4)) < 12 && Math.abs(playerPosition[2]) < WORLD_DEPTH * .44
  return <main className="game-shell">
    <Canvas shadows dpr={[1, 1.75]}>
      <PerspectiveCamera makeDefault position={[145, 175, 190]} fov={48} />
      <Scene cameraMode={cameraMode} playerPosition={playerPosition} onPositionChange={setPlayerPosition} />
      {showGrid && <Grid args={[WORLD_WIDTH, WORLD_DEPTH]} position={[0, 0.06, 0]} cellSize={ZONE_SIZE} cellThickness={1.2} sectionSize={ZONE_SIZE} sectionThickness={2} fadeDistance={1800} infiniteGrid={false} />}
    </Canvas>
    <header className="hud top-left">
      <div className="brand">BATTLE FIGHT <span>SCHOOL OF ROCK</span></div>
      <div className="subline">THAI MECHANIC MMORPG · WORLD TEST BUILD 0.2</div>
    </header>
    <section className="hud top-right">
      <div className="zone-label">ZONE {currentZone.id} <small>({currentZone.city})</small></div>
      <div className="coordinates">X {Math.round(playerPosition[0])} · Z {Math.round(playerPosition[2])} · {isSwimming ? 'SWIMMING' : 'ON FOOT'}</div>
    </section>
    <nav className="hud controls">
      <button className={cameraMode === 'isometric' ? 'active' : ''} onClick={() => setCameraMode('isometric')}>ISOMETRIC</button>
      <button className={cameraMode === 'third-person' ? 'active' : ''} onClick={() => setCameraMode('third-person')}>THIRD PERSON</button>
      <button onClick={() => setShowGrid(v => !v)}>{showGrid ? 'HIDE GRID' : 'SHOW 9×16 GRID'}</button>
    </nav>
    <footer className="hud help">WASD เดิน · ลากเมาส์หมุนกล้อง · ล้อเมาส์ซูม · Mobile: เตรียมเพิ่ม Analog ในโมดูลถัดไป</footer>
    <div className="crosshair">+</div>
  </main>
}